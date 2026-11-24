// The gun well and the two turrets, as the films' set has them (frames 40, 41, 42): the passage in
// from the ring corridor's inner wall (plan.js TURRETS.in) to the round ladder well at the saucer's
// middle, lined as the top hatch's tube is with large beige pads, light showing through the seams
// between their rows, and the ladder up and down through it; at its ends the two quad-laser
// turrets. Each is a cramped, dark round pod: the gunner's seat on its post, the big curved white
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
// climb back. The ladder runs up the middle of the well; the passage comes in to it along
// TURRETS.in, and both turrets look out the other way, along TURRETS.face.
//
// The areas and doorways are plan.js's (AREAS.turrets, DOORWAYS.turrets). What this file gives,
// as every part of the inside does (stock.js, rooms):
//   build({ zones })               builds into zones[<zone>] and returns what idle moves
//   controls                       the controls in it
//   idle(t, own, drive)            every frame aboard
import { bin, mesh, ribbedHose, surfaces, soilAtFloor, SHAFT_PAD } from './kit.js';
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { RING, TURRETS, wellAt, ring } from './plan.js';

const IN = TURRETS.in;                              // the bearing the passage comes in along
const FACE = TURRETS.face;                          // the way the turrets look out, a bearing
const [OX, OZ] = wellAt(0);                         // the ladder's middle
const TOP = TURRETS.top;                            // the upper turret's deck
const BOTTOM = TURRETS.bottom;                      // the lower turret's deck: someone standing there has the well's deck over their head
const HATCH = TURRETS.hatch;                        // the hatches' radius, round the ladder
const WELL = TURRETS.well;                          // the well's padded tube round the ladder
const PASS = TURRETS.pass;                          // the passage's half width and its ceiling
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
const SEAM = SHAFT_PAD.h;                           // the pads' rows: light shows through the seam between each two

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
const PODS = { top: pod(TOP, 1, TOP + 2.25, 0.16), bottom: pod(BOTTOM, -1, -0.08, -0.5) };

///////////////
// Building blocks
///////////////

// Static parts, gathered by material and merged into one mesh each when a zone is done. A material
// with vertex colours (the shaft's pads) has them soiled toward the deck.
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
      if (material.vertexColors) soilAtFloor(merged);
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
    if (faces.includes('top')) quad(p(r0, s, y1), p(r0, e, y1), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('bottom')) quad(p(r0, s, y0), p(r1, s, y0), p(r1, e, y0), p(r0, e, y0), us * r1, ue * r1, 0, r1 - r0);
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
  g.computeVertexNormals();
  return g;
}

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
  pen.fillStyle = '#2B2D30';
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

// The breech housing's skin (40, 41): white enamel gone ivory, a seam round it, scuffs and grime
// in the ribs. One wrap round the drum to the canvas's width.
function enamel(pen, w, h) {
  pen.fillStyle = '#D9D6CC';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    pen.fillStyle = `rgba(70,64,54,${0.05 + 0.12 * hash(i + 3)})`;
    pen.fillRect(hash(i) * w, hash(i + 40) * h, 2 + 10 * hash(i + 9), 1 + 3 * hash(i + 17));
  }
  pen.fillStyle = 'rgba(60,56,48,0.6)';
  pen.fillRect(0, h * 0.48, w, 3);
  pen.fillRect(w * 0.3, 0, 2, h);
}

///////////////
// The passage and the well
///////////////

// The passage in, the padded well round the ladder and its tube up to the upper turret, the
// lit seams, and the ladder.
function buildWell(zone, mat) {
  const kit = batch();
  const { add } = kit;
  const shared = surfaces();
  const r0 = Math.sqrt(WELL * WELL - PASS.half * PASS.half);   // where the passage's walls meet the well's
  const long = RING.r0 - r0;
  const [mx, , mz] = ring(IN, r0 + long / 2);
  const across = (s, d) => [ring(IN, s)[0] + d * Math.cos(IN), ring(IN, s)[2] - d * Math.sin(IN)];
  // The passage: grating deck, padded walls with light through the seams between the rows, a
  // dark ceiling, ribs every metre, a pipe down each side, lamps overhead.
  const deck = new THREE.PlaneGeometry(PASS.half * 2, long + 0.1);
  deck.rotateX(-Math.PI / 2);
  add(deck, mat.grating, mx, 0.002, mz, IN);
  const roof = new THREE.PlaneGeometry(PASS.half * 2, long);
  roof.rotateX(Math.PI / 2);
  add(roof, mat.ceiling, mx, PASS.high, mz, IN);
  for (const side of [-1, 1]) {
    const wall = new THREE.PlaneGeometry(long, PASS.high - 0.12);
    const uv = wall.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * long, 0.12 + uv.getY(i) * (PASS.high - 0.12));
    const [wx, wz] = across(r0 + long / 2, side * PASS.half);
    add(wall, mat.pads, wx, 0.12 + (PASS.high - 0.12) / 2, wz, IN + (side * Math.PI) / 2);
    add(new THREE.PlaneGeometry(long, 0.12), mat.dark, wx, 0.06, wz, IN + (side * Math.PI) / 2);
    for (let y = SEAM; y < PASS.high - 0.1; y += SEAM) {
      const [sx, sz] = across(r0 + long / 2, side * (PASS.half - 0.006));
      add(new THREE.PlaneGeometry(long, 0.014), mat.seam, sx, y, sz, IN + (side * Math.PI) / 2);
    }
    const [px, pz] = across(r0 + long / 2, side * (PASS.half - 0.08));
    add(new THREE.CylinderGeometry(0.045, 0.045, long, 6), mat.pipe, px, 2.12, pz, IN, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.03, 0.03, long, 6), mat.rust, px, 2.22, pz, IN, Math.PI / 2);
  }
  for (let s = r0 + 0.4; s < RING.r0 - 0.2; s += 1.0) {
    const [x, , z] = ring(IN, s);
    add(new THREE.BoxGeometry(PASS.half * 2 + 0.02, 0.12, 0.12), shared.frame, x, PASS.high - 0.06, z, IN);
    for (const side of [-1, 1]) {
      const [rx, rz] = across(s, side * (PASS.half - 0.03));
      add(new THREE.BoxGeometry(0.06, PASS.high, 0.1), shared.frame, rx, PASS.high / 2, rz, IN);
      for (let y = 0.35; y < PASS.high; y += 0.5) add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), shared.grip, rx - side * 0.035 * Math.cos(IN), y, rz + side * 0.035 * Math.sin(IN), IN + Math.PI / 2, 0, Math.PI / 2);
    }
    add(new THREE.BoxGeometry(0.42, 0.03, 0.16), mat.dark, x, PASS.high - 0.135, z, IN);
    add(new THREE.BoxGeometry(0.36, 0.012, 0.1), mat.lamp, x, PASS.high - 0.156, z, IN);
  }
  // The well: its padded tube, open to the passage below the passage's ceiling and whole above it
  // up to the upper turret's deck; a vertical strap between each two columns of pads and a lit
  // seam between each two rows (42).
  const open = Math.asin(PASS.half / WELL);
  const [a0, a1] = [IN + open, IN + Math.PI * 2 - open];
  add(arc(OX, OZ, WELL, WELL, a0, a1, 0.12, PASS.high, 24, 'inner'), mat.pads);
  add(arc(OX, OZ, WELL, WELL, a0, a1, 0, 0.12, 24, 'inner'), mat.dark);
  add(arc(OX, OZ, WELL, WELL, IN, IN + Math.PI * 2, PASS.high, TOP, 28, 'inner'), mat.pads);
  for (let y = SEAM; y < TOP - 0.05; y += SEAM) {
    const whole = y > PASS.high;
    add(arc(OX, OZ, WELL - 0.006, WELL - 0.006, whole ? IN : a0, whole ? IN + Math.PI * 2 : a1, y - 0.007, y + 0.007, 28, 'inner'), mat.seam);
  }
  for (let k = 0; k * SHAFT_PAD.w < (a1 - a0) * WELL; k += 1) {
    const a = a0 + (k * SHAFT_PAD.w) / WELL;
    add(new THREE.BoxGeometry(0.045, TOP, 0.03), shared.frame, OX + (WELL - 0.012) * Math.sin(a), TOP / 2, OZ + (WELL - 0.012) * Math.cos(a), a);
  }
  for (const side of [-1, 1]) {
    const a = IN + side * open;
    add(new THREE.BoxGeometry(0.1, PASS.high, 0.12), shared.frame, OX + WELL * Math.sin(a), PASS.high / 2, OZ + WELL * Math.cos(a), a);
  }
  add(new THREE.BoxGeometry(PASS.half * 2 + 0.1, 0.14, 0.12), shared.frame, ...[ring(IN, r0)[0], PASS.high - 0.07, ring(IN, r0)[2]], IN);
  // A guarded lamp on the tube's wall beside the ladder.
  const [sx, sz] = at(-0.2, 0.68);
  add(new THREE.BoxGeometry(0.09, 0.46, 0.18), shared.frame, sx, 1.63, sz, FACE);
  add(new THREE.BoxGeometry(0.045, 0.32, 0.1), mat.lamp, sx - 0.06 * E[0], 1.63, sz - 0.06 * E[1], FACE);
  for (const h of [1.50, 1.63, 1.76]) add(new THREE.BoxGeometry(0.065, 0.018, 0.14), shared.iron, sx - 0.07 * E[0], h, sz - 0.07 * E[1], FACE);
  // The deck round the hatch, the hatch's raised rim, the underside of the upper turret's deck
  // round its hatch at the tube's head, and that hatch's rim.
  add(arc(OX, OZ, HATCH, WELL, 0, Math.PI * 2, -0.06, 0.001, 18, 'top'), mat.deck);
  add(arc(OX, OZ, HATCH, HATCH + 0.08, 0, Math.PI * 2, 0, 0.06, 18, 'inner outer top'), mat.yellow);
  add(arc(OX, OZ, HATCH + 0.06, WELL, 0, Math.PI * 2, TOP - 0.02, TOP, 18, 'bottom'), mat.ceiling);
  add(arc(OX, OZ, HATCH, HATCH + 0.06, 0, Math.PI * 2, TOP - 0.14, TOP, 18, 'inner outer bottom'), mat.yellow);
  // The ladder: two rails up through both hatches on the far side, and rungs between them.
  const [lx, lz] = at(0.3);
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(0.05, TOP + 1.0 - BOTTOM, 0.05), shared.frame, lx + side * 0.22 * E[0], (TOP + 1.0 + BOTTOM) / 2, lz + side * 0.22 * E[1], FACE);
  for (let y = BOTTOM + 0.3; y < TOP + 0.9; y += 0.3) add(new THREE.CylinderGeometry(0.026, 0.026, 0.44, 8).rotateZ(Math.PI / 2), shared.grip, lx, y, lz, FACE);
  for (const y of [1.0, -0.8, TOP + 0.6, BOTTOM + 1.0, 2.6]) add(new THREE.BoxGeometry(0.1, 0.1, 0.12), mat.dark, lx + 0.22 * E[0], y, lz + 0.22 * E[1], FACE);
  kit.done(zone);
  // What the ladder's controls are pointed at: the ladder above the deck, and the hatch.
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.12), mat.hidden);
  up.position.set(lx, 1.4, lz);
  up.rotation.y = FACE;
  up.name = 'falcon-ladder-up';
  zone.add(up);
  const down = new THREE.Mesh(arc(0, 0, HATCH - 0.02, HATCH + 0.1, 0, Math.PI * 2, 0.0, 0.07, 18, 'top inner outer'), mat.yellow);
  down.position.set(OX, 0, OZ);
  down.name = 'falcon-ladder-down';
  zone.add(down);
  // Two lamps: the guarded one by the ladder, warm, and one halfway along the passage, so the way
  // in is lit from the corridor.
  const lamp = new THREE.PointLight('#FFD9A8', 2.6, 4.2, 1.5);
  lamp.position.set(sx - 0.23 * E[0], 1.9, sz - 0.23 * E[1]);
  zone.add(lamp);
  const midway = new THREE.PointLight('#EDE2CC', 2.2, 4.7, 1.5);
  const half = ring(IN, (RING.r0 + HATCH + PASS.half) / 2);
  midway.position.set(half[0], 2.0, half[2]);
  zone.add(midway);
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
  pen.font = `bold ${Math.round(h * 0.7)}px monospace`;
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.fillText(`HITS ${String(hits).padStart(2, '0')}`, 4, h / 2);
  pen.textAlign = 'right';
  pen.fillText(`SHOTS ${String(shots).padStart(2, '0')}`, w - 4, h / 2);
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

// A thin bar from a to b.
function strut(a, b, thick) {
  const [p, q] = [v3(a), v3(b)];
  const g = new THREE.BoxGeometry(thick, thick, p.distanceTo(q));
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

// The breech housing's drum (40, 41), turned about its axis from its back (y = 0) to its front: a
// fat white drum with a rolled lip, and in its front face a deep round recess stepped down in
// ribs toward a hub. Each point is [radius, along].
const BREECH = [[0.001, 0], [0.26, 0], [0.31, 0.03], [0.34, 0.1], [0.345, 0.44], [0.33, 0.53], [0.3, 0.58], [0.26, 0.6], [0.23, 0.57],
  [0.215, 0.575], [0.19, 0.53], [0.175, 0.535], [0.15, 0.49], [0.135, 0.495], [0.11, 0.45], [0.06, 0.43], [0.001, 0.43]];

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
  const wallAt = (a, inset = 0) => [cx + (POD.r - inset) * Math.sin(a), cz + (POD.r - inset) * Math.cos(a)];
  // The wall all round but ahead, where the bulkhead stands; pillars at its two edges.
  add(arc(cx, cz, POD.r, POD.r, FACE + POD.cut, FACE + Math.PI * 2 - POD.cut, deck, roof, 24, 'inner'), mat.works);
  const edges = [-1, 1].map((s) => {
    const a = FACE + s * POD.cut;
    const [x, z] = wallAt(a);
    add(new THREE.BoxGeometry(0.2, roof - deck, 0.36), mat.dark, x + 0.08 * Math.sin(a), (deck + roof) / 2, z + 0.08 * Math.cos(a), a);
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
  const bulk = new THREE.ShapeGeometry(plate, 28);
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
    add(new THREE.BoxGeometry(0.07, vRoof - vDeck, 0.05).translate(s * (PORT.r + 0.12), (vRoof + vDeck) / 2, 0.025).applyMatrix4(toPort), mat.rib);
    for (let v = vDeck + 0.2; v < vRoof; v += 0.32) add(new THREE.BoxGeometry(0.03, 0.03, 0.02).translate(s * (PORT.r + 0.12), v, 0.06).applyMatrix4(toPort), mat.rail);
  }
  add(new THREE.BoxGeometry(0.7, Math.min(0.3, vRoof - PORT.r - 0.12), 0.04).translate(0, (vRoof + PORT.r + 0.06) / 2, 0.02).applyMatrix4(toPort), mat.redPaint);
  add(new THREE.BoxGeometry(0.8, 0.24, 0.05).translate(0, vDeck + 0.3, 0.025).applyMatrix4(toPort), mat.dark);
  // The port's frame: a heavy ring at the bulkhead, a lighter one where the tube meets the dome,
  // a hub ring at the dome's crown, and eight spokes from the frame along the tube and over the
  // dome to the hub, all just inside the glass.
  const ringAt = (radius, thick, w, segs) => add(new THREE.TorusGeometry(radius, thick, 6, segs).translate(0, 0, -w).applyMatrix4(toPort), mat.frame);
  ringAt(PORT.r + 0.01, 0.055, 0, 32);
  ringAt(PORT.r - 0.03, 0.025, PORT.tube, 28);
  const crown = PORT.dome * Math.sqrt(1 - (0.1 / PORT.r) ** 2);
  ringAt(0.1, 0.028, PORT.tube + crown - 0.03, 14);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const point = (radius, w) => on(radius * Math.cos(a), radius * Math.sin(a), w);
    const inset = PORT.r - 0.035;
    add(strut(point(inset, 0), point(inset, PORT.tube), 0.03), mat.frame);
    let last = point(inset, PORT.tube);
    for (let j = 1; j <= 4; j += 1) {
      const angle = (j / 4) * Math.acos(0.1 / PORT.r);
      const radius = Math.max(0.1, inset * Math.cos(angle));
      const next = point(radius, PORT.tube + (PORT.dome - 0.03) * Math.sin(angle) * (j === 4 ? crown / PORT.dome : 1));
      add(strut(last, next, 0.028), mat.frame);
      last = next;
    }
  }
  // Deck and ceiling: a round floor with the hatch in it (only the upper turret is climbed up
  // into through its floor; the lower one has its hatch overhead), the ceiling over the pod.
  const disc = (y, holed) => {
    const shape = new THREE.Shape();
    shape.absarc(cx, -cz, POD.r, 0, Math.PI * 2, false);
    if (holed) {
      const gap = new THREE.Path();
      gap.absarc(OX, -OZ, HATCH, 0, Math.PI * 2, true);
      shape.holes.push(gap);
    }
    const g = new THREE.ShapeGeometry(shape, 24);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  };
  add(disc(deck, up > 0), mat.deck);
  add(disc(roof, up < 0), mat.ceiling);
  if (up > 0) add(arc(OX, OZ, HATCH, HATCH + 0.09, 0, Math.PI * 2, deck, deck + 0.06, 18, 'inner outer top'), mat.yellow);
  else add(arc(OX, OZ, HATCH, HATCH + 0.12, 0, Math.PI * 2, roof - 0.08, roof, 18, 'inner outer bottom'), mat.yellow);
  // Ribs up the wall, and a ring of conduit round it at waist height.
  for (let k = 0; k < 10; k += 1) {
    const a = FACE + Math.PI * 2 * ((k + 0.5) / 10);
    if (Math.abs(Math.atan2(Math.sin(a - FACE), Math.cos(a - FACE))) < POD.cut + 0.1) continue;
    const [x, z] = wallAt(a, 0.05);
    add(new THREE.BoxGeometry(0.08, roof - deck, 0.1), mat.rib, x, (deck + roof) / 2, z, a);
  }
  add(arc(cx, cz, POD.r - 0.12, POD.r - 0.04, FACE + POD.cut + 0.15, FACE + Math.PI * 2 - POD.cut - 0.15, deck + 0.9, deck + 0.97, 18, 'inner top bottom'), mat.pipe);
  // The red panels (40, 41): a tall one on the wall across from the breech with rails like a
  // ladder's beside it, and a wide one on the breech's side over the housing; each in a dark frame.
  const panelOn = (a, y, w, h, material) => {
    const [x, z] = wallAt(a, 0.04);
    add(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03), mat.dark, x, y, z, a);
    const [ix, iz] = wallAt(a, 0.06);
    add(new THREE.BoxGeometry(w, h, 0.02), material, ix, y, iz, a);
  };
  const across = (a) => FACE - side * a;              // round the wall from the face toward the gunner's far side from the breech
  panelOn(across(1.35), deck + 1.35, 0.42, 0.9, mat.redPaint);
  panelOn(across(1.35), deck + 0.55, 0.42, 0.42, mat.dark);
  for (const da of [1.66, 1.82]) {
    const [x, z] = wallAt(across(da), 0.09);
    add(new THREE.BoxGeometry(0.025, roof - deck - 0.3, 0.025), mat.rail, x, (deck + roof) / 2, z, across(da));
  }
  for (let y = deck + 0.35; y < roof - 0.2; y += 0.17) {
    const [x, z] = wallAt(across(1.74), 0.09);
    add(new THREE.BoxGeometry(0.17, 0.018, 0.018), mat.rail, x, y, z, across(1.74));
  }
  panelOn(FACE + side * 1.45, deck + 1.55, 0.6, 0.32, mat.redPaint);
  panelOn(FACE + side * 2.1, deck + 1.3, 0.36, 0.5, mat.redPaint);
  // The round lamps overhead (40): a sloped grey panel above the gunner on the side away from the
  // breech set with red and amber lamps in hooded rings, and a ring of them round the ceiling's
  // edge.
  const lampAt = (x, y, z, k) => {
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), mat.dark, x, y + 0.01, z);
    add(new THREE.SphereGeometry(0.036, 8, 5), [mat.red, mat.amber, mat.red, mat.cream][k % 4], x, y - 0.012, z);
  };
  {
    const [x, z] = at(0.75, -side * 0.62);
    const tilt = side * 0.5;
    const panel = new THREE.Group();
    panel.position.set(x, roof - 0.28, z);
    panel.rotation.set(0, FACE, tilt, 'YXZ');
    panel.updateMatrix();
    const g = new THREE.BoxGeometry(0.5, 0.05, 0.62).applyMatrix4(panel.matrix);
    add(g, mat.grey);
    for (let k = 0; k < 6; k += 1) {
      const v = new THREE.Vector3(((k % 2) - 0.5) * 0.24, -0.04, (Math.floor(k / 2) - 1) * 0.18).applyMatrix4(panel.matrix);
      lampAt(v.x, v.y + 0.01, v.z, k);
    }
  }
  for (let k = 0; k < 9; k += 1) {
    const a = FACE + POD.cut + 0.3 + k * ((Math.PI * 2 - 2 * POD.cut - 0.6) / 8);
    const [x, z] = wallAt(a, 0.2);
    lampAt(x, roof - 0.02, z, k + 1);
  }
  // The breech housing (40, 41): the big white drum at the gunner's side, its recessed face turned
  // forward and in, toward the space ahead of the seat, on a white pedestal; a ribbed grey hose from its back up into the ceiling.
  const drum = new THREE.LatheGeometry(BREECH.map(([radius, y]) => new THREE.Vector2(radius, y)), 22);
  const [bx, bz] = at(1.02, side * 0.7);
  const lay = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(D[0] - side * 0.75 * E[0], 0.12 * up, D[1] - side * 0.75 * E[1]).normalize());
  drum.applyQuaternion(lay);
  add(drum, mat.enamel, bx, deck + 0.82, bz);
  for (const k of [0.18, 0.3]) {
    const band = new THREE.TorusGeometry(0.348, 0.018, 5, 22).rotateX(Math.PI / 2).translate(0, k, 0).applyQuaternion(lay);
    add(band, mat.enamel, bx, deck + 0.82, bz);
  }
  add(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 14), mat.enamel, bx + 0.12 * D[0], deck + 0.25, bz + 0.12 * D[1]);
  const [fx, fz] = at(TURRETS.breech);
  add(new THREE.CylinderGeometry(0.26, 0.3, 0.42, 16), mat.enamel, fx, deck + 0.21, fz);
  add(new THREE.SphereGeometry(0.26, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), mat.enamel, fx, deck + 0.42, fz);
  kit.done(zone);
  const hose = bin();
  const [hx, hz] = at(0.82, side * 0.7);
  const [tx, tz] = at(0.6, side * 0.95);
  ribbedHose(hose, [[hx, deck + 0.95, hz], [hx, deck + 1.35, hz], [tx, roof - 0.35, tz], [tx, roof, tz]], 0.045, 0.09, 6);
  mesh(zone, hose, shared.pipe, `falcon-turret-${which}-hose`);
  // The seat's foot.
  const [sx, sz] = at(SEAT_OUT);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.05, 12), mat.dark);
  foot.position.set(sx, deck + 0.025, sz);
  zone.add(foot);

  // The glass: a tube out from the port and a dome closing it, both showing the world outside.
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(PORT.r, PORT.r, PORT.tube, 28, 1, true), basic('#000000'));
  tube.quaternion.copy(along);
  tube.position.copy(C).addScaledVector(A, PORT.tube / 2);
  const cap = new THREE.SphereGeometry(PORT.r, 28, 7, 0, Math.PI * 2, 0, Math.PI / 2);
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
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), mat.rail);
  post.position.set(sx, deck + 0.25, sz);
  zone.add(post);
  const seat = new THREE.Group();
  seat.name = `falcon-turret-${which}-seat`;
  seat.position.set(sx, deck + 0.42, sz);
  const rest = FACE;                                // the seat at rest faces back toward the hatch, its back to the port
  seat.rotation.y = rest;
  for (const [w, h, d, x, y, z, m] of [
    [0.48, 0.1, 0.46, 0, 0, 0, mat.cushion],        // the seat
    [0.5, 0.06, 0.48, 0, -0.07, 0, mat.dark],       // its pan
    [0.46, 0.66, 0.1, 0, 0.4, 0.24, mat.cushion],   // the back
    [0.5, 0.7, 0.04, 0, 0.4, 0.3, mat.rib],         // the back's shell
    [0.32, 0.18, 0.1, 0, 0.82, 0.22, mat.cushion],  // the head rest
  ]) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    piece.position.set(x, y, z);
    seat.add(piece);
  }
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.36), mat.dark);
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
  const grips = up > 0 ? { y: 1.1 - 0.5, z: -0.62 } : { y: 1.1 - 0.72, z: -0.5 };
  const yokeKit = batch();
  // The column, the control box on it with its lamps and keys, and a handgrip standing either
  // side of it on a bracket, brass sleeved, a black knob on each (40, 41).
  yokeKit.add(new THREE.BoxGeometry(0.1, grips.y - 0.17, 0.1), mat.dark, 0, (grips.y - 0.17) / 2, grips.z + 0.06);
  yokeKit.add(new THREE.BoxGeometry(0.26, 0.3, 0.16), mat.box, 0, grips.y, grips.z);
  yokeKit.add(new THREE.BoxGeometry(0.27, 0.04, 0.17), mat.grey, 0, grips.y + 0.16, grips.z);
  for (let k = 0; k < 6; k += 1) yokeKit.add(new THREE.BoxGeometry(0.03, 0.022, 0.01), [mat.red, mat.amber, mat.cream][k % 3], -0.075 + (k % 3) * 0.075, grips.y + 0.07 - Math.floor(k / 3) * 0.06, grips.z - 0.082);
  for (let k = 0; k < 4; k += 1) yokeKit.add(new THREE.BoxGeometry(0.04, 0.03, 0.012), mat.grey, -0.07 + (k % 2) * 0.14, grips.y - 0.08 - Math.floor(k / 2) * 0.045, grips.z - 0.082);
  for (const s of [-1, 1]) {
    yokeKit.add(new THREE.BoxGeometry(0.12, 0.04, 0.05), mat.dark, s * 0.18, grips.y - 0.08, grips.z);
    yokeKit.add(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 8), mat.brass, s * 0.25, grips.y + 0.04, grips.z);
    yokeKit.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), mat.grip, s * 0.25, grips.y - 0.1, grips.z);
    yokeKit.add(new THREE.CylinderGeometry(0.032, 0.026, 0.06, 8), mat.grip, s * 0.25, grips.y + 0.2, grips.z);
    yokeKit.add(new THREE.BoxGeometry(0.012, 0.012, 0.012), mat.red, s * 0.25, grips.y + 0.235, grips.z);
  }
  // The display hangs across the foot of the seated view in the upper turret, on an arm up from
  // the control box, and across its head in the lower, on an arm down from the ceiling, so that
  // the port's middle stays clear; its face is turned square to the eye.
  const below = (Math.asin(p.ahead[1]) - (up > 0 ? 0.42 : -0.42));
  const shown = { y: eyeIn[1] + 0.45 * Math.sin(below), z: eyeIn[2] - 0.45 * Math.cos(below) };
  const tiltBack = -Math.atan2(eyeIn[1] - shown.y, eyeIn[2] - shown.z);
  const [armFrom, armTo] = up > 0 ? [grips.y + 0.18, shown.y] : [shown.y, roof - deck];
  yokeKit.add(new THREE.BoxGeometry(0.03, armTo - armFrom, 0.03), mat.dark, 0, (armFrom + armTo) / 2, shown.z - 0.05);
  yokeKit.add(new THREE.BoxGeometry(SCOPE.w + 0.04, SCOPE.h + 0.04, 0.05), mat.dark, 0, shown.y, shown.z, 0, tiltBack);
  yokeKit.add(new THREE.BoxGeometry(SCOPE.w - 0.02, SCOPE.h - 0.02, 0.04).translate(0, 0, -0.035), mat.grey, 0, shown.y, shown.z, 0, tiltBack);
  for (let k = 0; k < 4; k += 1) yokeKit.add(new THREE.BoxGeometry(SCOPE.w - 0.06, 0.008, 0.01).translate(0, -0.04 + k * 0.025, -0.058), mat.dark, 0, shown.y, shown.z, 0, tiltBack);
  yokeKit.done(yoke);
  const screen = new THREE.Group();
  screen.position.set(0, shown.y, shown.z);
  screen.rotation.x = tiltBack;
  screen.translateZ(0.027);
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

  // What a click fires: the grips, and while seated the whole of the port, so that a click
  // wherever the gunner points out of it fires there.
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.18), mat.hidden);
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

  const lamp = new THREE.PointLight('#FFD2B4', 3.2, 3.6, 1.5);
  lamp.position.set(at(1.55, -side * 0.35)[0], roof - 0.3, at(1.55, -side * 0.35)[1]);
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
    yoke, sides, barrels, screen, cross, blips, burst, miss, pips, score, craft, bolts, ring: reticle,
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
  const shared = surfaces();
  const mat = {
    works: new THREE.MeshStandardMaterial({ map: tile(256, works, 1.1), roughness: 0.8, side: both }),
    grating: new THREE.MeshStandardMaterial({ map: tile(256, grating, 1.5), roughness: 0.8, side: both }),
    pads: shared.shaft.clone(),
    seam: basic('#FFF0D2'),
    deck: std('#3E4145', { rough: 0.85, side: both }),
    ceiling: std('#2C2E32', { rough: 0.9, side: both }),
    bulkhead: new THREE.MeshStandardMaterial({ map: tile(256, works, 1.1), color: '#9EA0A4', roughness: 0.75, metalness: 0.15, side: both }),
    frame: std('#2F3135', { rough: 0.6, metal: 0.4, side: both }),
    rib: std('#55585C', { rough: 0.7, metal: 0.2, side: both }),
    dark: std('#26282B', { rough: 0.7, metal: 0.25, side: both }),
    box: std('#3A3C41', { rough: 0.5, metal: 0.35 }),
    grey: std('#77797D', { rough: 0.7, metal: 0.2, side: both }),
    gun: std('#4A4C50', { rough: 0.5, metal: 0.5, flat: false }),
    rail: std('#9A9C9E', { rough: 0.45, metal: 0.6, side: both }),
    pipe: std('#9C9B94', { rough: 0.55, metal: 0.4, side: both }),
    rust: std('#7C4430', { rough: 0.8, side: both }),
    yellow: std('#B8902C', { rough: 0.7, side: both }),
    redPaint: std('#8C2A22', { rough: 0.75, metal: 0.1 }),
    enamel: new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, enamel), roughness: 0.45, metalness: 0.05, side: both }),
    brass: std('#A88A4C', { rough: 0.35, metal: 0.75, flat: false }),
    cushion: std('#8F846E', { rough: 0.95 }),
    grip: std('#1E1F21', { rough: 0.6 }),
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
    barrel: new THREE.CylinderGeometry(0.026, 0.032, 0.72, 10).rotateX(Math.PI / 2),
    muzzle: new THREE.CylinderGeometry(0.04, 0.036, 0.09, 10).rotateX(Math.PI / 2),
    sleeve: new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10).rotateX(Math.PI / 2),
    bolt: new THREE.BoxGeometry(0.012, 0.012, 0.3),
    fighter: fighter(),
  };
  mat.pads.side = both;
  mat.pads.color.set('#C6C4B4');
  buildWell(zones.well, mat);
  return { top: buildPod(zones.turretTop, mat, 'top'), bottom: buildPod(zones.turretBottom, mat, 'bottom') };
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
  { id: 'turret-up', part: 'falcon-ladder-up', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the upper gun turret', to: { at: STEP_OFF(TOP), facing: lookOut, seconds: 3.2, how: 'climb' } },
  { id: 'turret-down', part: 'falcon-ladder-down', kind: 'ladder', act: 'go', label: 'Hatch: climb down to the lower gun turret', to: { at: STEP_OFF(BOTTOM), facing: lookOut, seconds: 2.6, how: 'climb' } },
  { id: 'turret-top-ladder', part: 'falcon-ladder-top', kind: 'ladder', act: 'go', label: 'Ladder: climb down to the gun well', to: { at: LANDING, facing: lookIn, seconds: 3.2, how: 'climb' } },
  { id: 'turret-bottom-ladder', part: 'falcon-ladder-bottom', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the gun well', to: { at: LANDING, facing: lookIn, seconds: 2.6, how: 'climb' } },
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
