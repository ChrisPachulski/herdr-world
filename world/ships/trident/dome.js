// The Trident's dome deck: the helm under the survey dome, at the top of the ladder from the bay.
//
// Overhead, the dome: a low faceted drum of six trapezoid side windows round one round top window,
// each in a thick black frame studded with bolts, a clear scratch pane inside each with white bars
// across its top and bottom, blue handrails and tan padded grips round the drum's foot, a label by
// each window (frames 32, 33, 34). Ahead, the forward windows in the housing's sloping face, three
// panes in thick black frames over the fork. Under them the chart table, its top no higher than the
// sight line to the yoke bar allows: the chart and the scope drawn live, the sweep turning, the
// survey's values changing in flight, a trackball, the reply keypad, range knobs, and a paper chart
// clipped on its port wing. At either hand the side consoles: grey switch panels, breakers and dials;
// on the port one the throttle quadrant and the home key, on the starboard one the scanner's
// waterfall, turned upright to the seated eye, and an attitude ball in an octagonal bezel; across the
// ceiling ahead of the dome an overhead strip of switches (frames 24, 25, 28). The helm chair on its
// pedestal with its harness, headrest, armrests and side-stick (26, 27); between the pilot's feet
// the round hooded viewsight looking straight down through the belly (27). Behind the chair the
// square hatch down to the bay in its thick frame with the red seal, its guard rails on three sides,
// the ladder's grab bars coming up through it, a TO BAY placard (31). A screen on an articulated arm
// and a camera with a long lens at the dome's windows (32, 33). Dim blue instrument light.
//
// Everything is in the room's coordinates, which are the hull's (plan.js). What never moves is
// built into a group of its own and joined into one mesh for each material, and every drawn panel
// is a patch of one shared sheet, so the deck draws in a few dozen calls; what moves, the windows,
// the live displays and what a control turns stay meshes of their own.
//
// Its edges are eased and its surfaces worn as what they are made of: hide on the chair, enamel on
// the panels, brushed metal on the fittings. The drawn panels are moulded plates lit by the room,
// with real switches, breakers and dial rims standing on them; only their lit chips glow.
//
// What this file gives:
//   AREAS and DOORWAYS                the dome deck; the well's hatch down to the bay
//   build, controls, idle, cockpit    as rooms() in stock.js wants them
//   readings(drive, t)                the survey's values the chart table shows
import { THREE, std, basic, ball, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECK, CEILING, HOUSING, DOME, HELM, CLIMBS, frontAt } from './plan.js';
import { surfaces, lit, hash, frame, plate, bar, rail, orient, lamp, hitBox, rounded, LAMPS, SCREEN, FACE } from './kit.js';
import { thrust, climb, SECONDS } from './flight.js';

export const AREAS = PLAN_AREAS.dome;
export const DOORWAYS = PLAN_DOORWAYS.dome;

const PI = Math.PI;
const TAU = PI * 2;

///////////////
// Measurements
///////////////

const F = DECK.dome;                                // the dome deck's floor
const ROOF = HOUSING.roof;                          // the housing's ceiling, where the dome's drum stands
const IN = HOUSING.inner;                           // the housing's inner half width
const AFT = LAYOUT.dome.z[1];                       // the back wall's face
const W = LAYOUT.well;
const T = LAYOUT.table;
const K = LAYOUT.consoles;
const SIDEPANE = { z: -3.42, y: 5.45, w: 0.6, h: 0.78, r: 0.1 };  // the housing's side window (hull.js SIDE.pane), cut through the liner
const LOCKERS = [[-4.1, 0.6], [-4.75, 0.6], [-5.4, 0.6]];            // the stowage lockers on each side wall: middle z, length
const LOCKER_NAMES = ['CHARTS', 'FILM', 'SPARE FUSES', 'HEADSETS', 'SURVEY LOG', 'FIRST AID'];
const EYE = HELM.eye;
const [SX, SZ] = LAYOUT.seat;
const VIEW = LAYOUT.viewsight;

// The housing's sloping front face, as a plane: up it, and its normal into the room. A point of the
// face is `slant` metres up the face from its foot on the floor.
const RISE = ROOF - F;
const LEAN = HOUSING.brow - HOUSING.foot;
const SLANT = Math.hypot(RISE, LEAN);
const FACE_UP = [0, RISE / SLANT, LEAN / SLANT];
const FACE_IN = [0, LEAN / SLANT, -RISE / SLANT];
const slantAt = (y) => ((y - F) / RISE) * SLANT;
const SILL = slantAt(HOUSING.sill);
const HEAD = slantAt(HOUSING.head);
// The three forward panes across the face, [from, to] along the face; the middle one is wide so the
// three prongs and the yoke bar show whole in it.
const PANES = [[-0.55, 0.55], [0.73, 1.45], [-1.45, -0.73]];

// The dome's drum: corner k of its foot (R0 from its middle) or of its top (R1), the slant height of
// a side, each side window's margins in its side, and how far the frames stand in from the glass.
const [DX, DZ] = DOME.at;
const R0 = DOME.r;
const R1 = 0.9;
const A0 = R0 * Math.cos(PI / DOME.sides);
const A1 = R1 * Math.cos(PI / DOME.sides);
const DRUM = Math.hypot(A0 - A1, DOME.top - ROOF);
const corner = (k, r) => {
  const a = PI / DOME.sides + (k * TAU) / DOME.sides;
  return [DX + r * Math.sin(a), DZ + r * Math.cos(a)];
};
const MARGIN = { foot: 0.12, top: 0.13, side: 0.15 };
const DEEP = 0.07;

// The chart table's top and its live display; the side consoles' tops, low at the inboard edge.
const TOP = T.top - 0.03;
const TABLE = { x: 0.7, z: [T.z[0] + 0.1, T.z[1]] };
const SHOW = { x: -0.02, z: -3.15, w: 0.96, h: 0.29 };
const LOW = K.top - 0.15;
const RISER = 0.3;                                  // the throttle quadrant and home key stand up on risers, high in the seated view
const consoleY = (x) => LOW + ((Math.abs(x) - K.x) / (IN - K.x)) * (K.top - LOW);

// The point lights: under the ceiling aft of the dome, and over the chart table.
const LIGHTS = [[0, ROOF - 0.08, -6.45], [0, 5.95, -3.6]];

///////////////
// What it is made of
///////////////

// As the kit wears its own surfaces (kit.js), for the materials only this deck has.
const CARE = { ship: 'trident', room: 'room', ahead: 0, scale: 1.3, grime: 0.16, chips: 0, relief: 0.06, spread: 0.08, dirt: '#2C2B2A', mirror: 0.03 };
const OF = {
  hide: { set: 'leather', setScale: 0.2, setStrength: [0.6, 1.1, 1.2], mirror: 0.08, fill: 1.3 },
  cloth: { set: 'canvas', setScale: 0.2, setStrength: [0.8, 1.8, 0.8] },
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.6, 1.4], mirror: 0.2 },
  brushed: { set: 'metal', setScale: 0.3, setStrength: [1.4, 1.8, 1.4], mirror: 0.45 },
  print: { set: 'plastic', setScale: 0.5, setStrength: [1, 2.2, 1.4], mirror: 0.12, fill: 3 },
};
const made = (colour, of, o) => wear(std(colour, { flat: false, ...o }), { ...CARE, ...OF[of] });

///////////////
// Small makers
///////////////

const put = (parent, geometry, material, x, y, z) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};
// A box, its edges eased so they catch the light; `r` for a rounder one, a cushion or a grip. Lamps
// and slivers keep plain edges: nothing would show on them.
function box(parent, w, h, d, material, x, y, z, r = 0) {
  const thin = Math.min(w, h, d);
  const plain = !material.isMeshStandardMaterial || thin < 0.0115;
  return put(parent, plain ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, r || Math.min(0.012, thin * 0.34), r > 0.015 ? 2 : 1), material, x, y, z);
}
// A turned part, r1 at its foot and r0 at its head, its rims rolled over by `ease`.
function cyl(parent, r0, r1, h, material, x, y, z, sides = 20, ease = Math.min(0.006, h * 0.3, r0 * 0.4, r1 * 0.4)) {
  const steps = ease > 0.015 ? 4 : 2;
  const roll = (radius, end) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = (PI / 2) * ((end < 0 ? i : steps - i) / steps);
    return new THREE.Vector2(radius - ease + ease * Math.sin(a), end * (h / 2 - ease + ease * Math.cos(a)));
  });
  const profile = [new THREE.Vector2(0, -h / 2), ...roll(r1, -1), ...roll(r0, 1), new THREE.Vector2(0, h / 2)];
  return put(parent, smoothed(new THREE.LatheGeometry(profile, sides), 0.9), material, x, y, z);
}
// An outline given depth along +z, the edges of its front rolled over by `ease` (and of its back,
// given `both`). A back that meets another part keeps its whole outline.
function cut(shape, depth, ease, { both = false, curveSegments = 4 } = {}) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: depth - (both ? 2 : 1) * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: ease > 0.012 ? 2 : 1, curveSegments });
  if (both) geometry.translate(0, 0, ease);
  else {
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i += 1) if (at.getZ(i) < 0) at.setZ(i, 0);
  }
  return smoothed(geometry, 0.9);
}

// A frame of the room: origin `at`, its z along `normal`, its y toward `up`.
function basis(at, normal, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...normal).normalize();
  const x = new THREE.Vector3(...up).cross(z).normalize();
  const y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}
const place = (mesh, matrix) => {
  mesh.applyMatrix4(matrix);
  return mesh;
};
const within = (matrix, x, y, z) => matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));

// A polygon of [x, y] points with its corners rounded to r, as a shape (or a hole, given a path).
function roundPoly(points, r, path = new THREE.Shape()) {
  const n = points.length;
  const at = (i) => points[(i + n) % n];
  const toward = (a, b) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const k = Math.min(r, Math.hypot(dx, dy) / 2) / (Math.hypot(dx, dy) || 1);
    return [a[0] + dx * k, a[1] + dy * k];
  };
  for (let i = 0; i < n; i += 1) {
    const p = at(i);
    const a = toward(p, at(i - 1));
    const b = toward(p, at(i + 1));
    if (i === 0) path.moveTo(...a);
    else path.lineTo(...a);
    path.quadraticCurveTo(p[0], p[1], ...b);
  }
  path.closePath();
  return path;
}
const disc = (r, path = new THREE.Path()) => {
  path.absarc(0, 0, r, 0, TAU, true);
  return path;
};
const moved = (shape, cx, cy) => new THREE.Path(shape.getPoints(4).map((p) => new THREE.Vector2(p.x + cx, p.y + cy)));

// A bolt head: a low round dome standing out of a face along +z (BOLT), up or down; dull, no glint.
const BOLT_UP = new THREE.SphereGeometry(0.0078, 8, 2, 0, TAU, 0, PI / 2).scale(1, 0.75, 1).translate(0, -0.002, 0);
const BOLT = BOLT_UP.clone().rotateX(PI / 2);
const BOLT_DOWN = BOLT_UP.clone().rotateX(PI);
// Bolts every `step` metres round a closed outline, standing at z on it, in a frame of the room.
function bolts(still, outline, step, z, matrix, material) {
  const points = outline.getSpacedPoints(Math.max(4, Math.round(outline.getLength() / step)));
  for (const p of points.slice(0, -1)) {
    const made = new THREE.Mesh(BOLT, material);
    made.position.set(p.x, p.y, z);
    still.add(place(made, matrix));
  }
}

// A flat strap from a to b, `w` wide, its face toward `facing`.
function strap(parent, a, b, w, thick, material, facing) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const made = box(parent, w, from.distanceTo(to), thick, material, 0, 0, 0);
  made.position.copy(from).lerp(to, 0.5);
  orient(made, facing, to.clone().sub(from).toArray());
  return made;
}

// Everything in `still`, joined into one mesh for each material and put in `zone`.
function gather(zone, still, name = 'trident-dome-still') {
  still.updateMatrixWorld(true);
  const lots = new Map();
  still.traverse((child) => {
    if (!child.isMesh) return;
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrixWorld);
    if (!lots.has(child.material)) lots.set(child.material, []);
    lots.get(child.material).push(g);
  });
  let k = 0;
  for (const [material, list] of lots) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const g of list) {
      position.set(g.attributes.position.array, at * 3);
      if (g.attributes.normal) normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.computeBoundingSphere();
    const made = new THREE.Mesh(geometry, material);
    made.name = `${name}-${k}`;
    k += 1;
    zone.add(made);
  }
}

///////////////
// The sheet: every drawn panel of the deck on one canvas
///////////////

const SHEET = 2048;

// Patches of one canvas, each drawn by its own `draw(pen, w, h)` and shown on a flat panel w by h
// metres; the canvas is drawn once every patch is laid out (done). Each panel is a thin moulded
// plate, its corners round and its rim rolled over, the drawing running on over the rim. They share
// one material, lit by the room; only what `lights(pen, w, h)` draws, a panel's lit chips, glows.
const GLOW = 1024;
function moulding(w, h, deep) {
  const r = Math.min(0.012, h * 0.22, w * 0.22);
  const ease = Math.min(deep * 0.8, r * 0.7);
  const round = [];
  [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy], k) => {
    for (let i = 0; i <= 2; i += 1) {
      const a = (k - 1 + i / 2) * (PI / 2);
      round.push([sx * (w / 2 - r), sy * (h / 2 - r), Math.cos(a), Math.sin(a)]);
    }
  });
  const ring = (inset, z, lean, up) => round.map(([x, y, c, s]) => [[x + c * (r - inset), y + s * (r - inset), z], [c * lean, s * lean, up]]);
  const rings = [ring(0, 0, 1, 0), ring(0, deep - ease, 1, 0), ring(ease * 0.3, deep - ease * 0.3, 0.7071, 0.7071), ring(ease, deep, 0, 1)];
  const corners = [];
  for (let k = 1; k < rings.length; k += 1) {
    for (let i = 0; i < round.length; i += 1) {
      const j = (i + 1) % round.length;
      const [a, b, c, d] = [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]];
      corners.push(a, b, c, a, c, d);
    }
  }
  const face = rings.at(-1);
  for (let i = 2; i < face.length; i += 1) corners.push(face[0], face[i - 1], face[i]);
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([p]) => p), 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(([, n]) => n), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(([p]) => [p[0] / w + 0.5, p[1] / h + 0.5]), 2));
}
function sheet() {
  const material = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6, metalness: 0.05, emissive: '#FFFFFF', emissiveIntensity: 0.9 });
  const patches = [];
  let [x, y, row] = [0, 0, 0];
  // A panel w by h at `matrix` (its face along the matrix's z), drawn at `ppm` pixels a metre and
  // standing `deep` out of what it is on.
  const panel = (parent, w, h, draw, matrix, ppm = 480, deep = Math.min(0.006, h * 0.08)) => {
    const pw = Math.ceil(w * ppm);
    const ph = Math.ceil(h * ppm);
    if (x + pw + 2 > SHEET) [x, y, row] = [0, y + row + 2, 0];
    const spot = { x: x + 1, y: y + 1, w: pw, h: ph, draw, lights: draw.lights };
    [x, row] = [x + pw + 2, Math.max(row, ph)];
    if (spot.y + ph > SHEET) throw new Error(`the dome's sheet is full at a ${w} by ${h} panel`);
    patches.push(spot);
    const geometry = moulding(w, h, deep);
    const uv = geometry.attributes.uv;
    const [u0, u1] = [(spot.x + 0.5) / SHEET, (spot.x + pw - 0.5) / SHEET];
    const [v0, v1] = [1 - (spot.y + ph - 0.5) / SHEET, 1 - (spot.y + 0.5) / SHEET];
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    const made = new THREE.Mesh(geometry, material);
    parent.add(place(made, matrix));
    return made;
  };
  const done = () => {
    const drawn = (size, ground, name) => canvasTex(size, size, (pen) => {
      pen.fillStyle = ground;
      pen.fillRect(0, 0, size, size);
      pen.scale(size / SHEET, size / SHEET);
      for (const p of patches) {
        if (!p[name]) continue;
        pen.save();
        pen.translate(p.x, p.y);
        pen.beginPath();
        pen.rect(0, 0, p.w, p.h);
        pen.clip();
        p[name](pen, p.w, p.h);
        pen.restore();
      }
    });
    material.map = drawn(SHEET, '#6E757C', 'draw');
    material.emissiveMap = drawn(GLOW, '#000000', 'lights');
    wear(material, { ...CARE, ...OF.print });
    material.needsUpdate = true;
  };
  return { panel, done, material };
}

// Words fitted inside a width, at most `size` pixels tall.
function words(pen, string, x, y, maxWidth, size, { color = '#F2F2EC', align = 'left', base = 'middle', weight = 700 } = {}) {
  const font = fitFont(pen, string, maxWidth, Math.max(8, Math.round(size)), FACE, weight, 1);
  text(pen, string, x, y, { font, color, align, base, track: '1px' });
}

// A placard: words on a plate, framed, fitted to its width.
const label = (string, { ground = '#F2F2EC', ink = '#14171C', rule = true } = {}) => (pen, w, h) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  if (rule) {
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, h * 0.07);
    pen.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  }
  words(pen, string, w / 2, h * 0.54, w * 0.84, h * 0.6, { color: ink, align: 'center' });
};

// How a grey switch panel w by h is laid out by `seed`: its plates in rows of six, each with a dial,
// three toggles or a pair of breakers, between its title band and its strip of names (`foot`, that
// strip's share of the height). The drawing and the parts that stand on it read the same.
const COLUMNS = 6;
const bandOf = (w, h) => Math.min(h * 0.11, w * 0.08);
function plates(w, h, seed, foot) {
  const top = bandOf(w, h);
  const tall = h * (1 - foot) - top;
  const rows = Math.max(1, Math.round(tall / (w / COLUMNS)));
  const [cw, rh] = [w / COLUMNS, tall / rows];
  return Array.from({ length: rows * COLUMNS }, (_, i) => {
    const [r, c] = [Math.floor(i / COLUMNS), i % COLUMNS];
    const k = hash(seed * 97 + r * 13 + c);
    return { x: c * cw, y: top + r * rh, w: cw, h: rh, k, kind: k < 0.3 ? 'dial' : k < 0.75 ? 'toggles' : 'breakers', up: [0, 1, 2].map((n) => hash(seed + r + c + n) > 0.5) };
  });
}

// A grey panel of switches under a dark title band, its lit indicators at the band's end and a
// strip of names along its foot: the LM's and the aft flight deck's panels (frames 24, 25, 28).
// What stands on it, its toggles, breakers and dial rims, is built over it by fitted().
const CHIPS = ['#6DFFA8', '#FFB627', '#7CCBFF', '#FF5A36'];
const panelOf = (seed, title, names = []) => {
  const foot = names.length ? 0.1 : 0;
  const draw = (pen, w, h) => {
    pen.fillStyle = '#7E858C';
    pen.fillRect(0, 0, w, h);
    for (const p of plates(w, h, seed, foot)) {
      // Each plate stands a little proud: light along its upper edges, shade along its lower ones.
      const lip = Math.max(1, Math.round(Math.min(p.w, p.h) * 0.025));
      const [px, py, pw, ph] = [p.x + 3, p.y + 3, p.w - 6, p.h - 6];
      pen.fillStyle = '#4A5056';
      pen.fillRect(px - 1, py - 1, pw + 2, ph + 2);
      pen.fillStyle = p.kind === 'breakers' ? '#737A81' : '#848B92';
      pen.fillRect(px, py, pw, ph);
      pen.fillStyle = 'rgba(255, 255, 255, 0.2)';
      pen.fillRect(px, py, pw, lip);
      pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
      pen.fillRect(px, py + ph - lip, pw, lip);
      if (p.kind === 'dial') dial(pen, p.x + p.w / 2, p.y + p.h * 0.45, Math.min(p.w, p.h) * 0.32, (p.k / 0.3) * 0.9);
      const marks = { dial: 1, toggles: 3, breakers: 2 }[p.kind];
      for (let i = 0; i < marks; i += 1) {
        const x = p.x + p.w * (marks === 3 ? 0.22 + i * 0.28 : marks === 2 ? 0.33 + i * 0.34 : 0.5);
        const wide = p.w * (marks === 1 ? 0.34 : 0.18);
        pen.fillStyle = '#E8E8E0';
        pen.fillRect(x - wide / 2, p.y + p.h * 0.845, wide, Math.max(1, p.h * 0.03));
        // The socket each switch stands in: a dark slot for a toggle, a pale ring for a breaker.
        if (marks === 1) continue;
        const across = marks === 3 ? w * 0.022 : w * 0.036;
        pen.fillStyle = marks === 3 ? '#23272C' : '#A4ABB1';
        pen.beginPath();
        if (marks === 3) pen.roundRect(x - across / 2, p.y + p.h * 0.5 - across * 1.1, across, across * 2.2, across * 0.3);
        else pen.arc(x, p.y + p.h * 0.5, across / 2, 0, TAU);
        pen.fill();
      }
    }
    const band = bandOf(w, h);
    pen.fillStyle = '#2A2E33';
    pen.fillRect(0, 0, w, band);
    words(pen, title, w * 0.03, band * 0.55, w * 0.6, band * 0.62);
    names.forEach((name, i) => {
      const cw = w / names.length;
      pen.fillStyle = '#2A2E33';
      pen.fillRect(i * cw + cw * 0.08, h - h * 0.09, cw * 0.84, h * 0.07);
      words(pen, name, i * cw + cw / 2, h - h * 0.055, cw * 0.76, h * 0.055, { align: 'center', color: '#E8E8E0' });
    });
    chips(pen, w, h, '#3A3F45');
  };
  const chips = (pen, w, h, unlit) => {
    const band = bandOf(w, h);
    for (let i = 0; i < 6; i += 1) {
      const dead = hash(seed * 31 + i) < 0.4;
      if (dead && !unlit) continue;
      pen.fillStyle = dead ? unlit : CHIPS[Math.floor(hash(seed * 7 + i) * CHIPS.length)];
      pen.fillRect(w * (0.67 + i * 0.054), band * 0.28, w * 0.036, band * 0.46);
    }
  };
  draw.lights = (pen, w, h) => chips(pen, w, h, null);
  Object.assign(draw, { seed, foot });
  return draw;
};

// A dial's rim, a toggle's collar and its bat, a breaker's button: one of each, placed many times.
const RIM = new THREE.TorusGeometry(1, 0.1, 5, 20);
const COLLAR = new THREE.CylinderGeometry(0.0085, 0.0105, 0.006, 8, 1, true).rotateX(PI / 2).translate(0, 0, 0.003);
const BAT = smoothed(new THREE.LatheGeometry([[0.0034, 0], [0.0052, 0.022], [0, 0.0255]].map(([r, y]) => new THREE.Vector2(r, y)), 6), 1.2).rotateX(PI / 2);
const BUTTON = smoothed(new THREE.LatheGeometry([[0.0125, 0], [0.0088, 0.004], [0.0082, 0.0135], [0, 0.0147]].map(([r, y]) => new THREE.Vector2(r, y)), 8), 0.7).rotateX(PI / 2);
const rimAt = (parent, matrix, x, y, r, material) => {
  const mesh = put(parent, RIM, material, 0, 0, 0);
  mesh.scale.set(r, r, r * 1.2);
  mesh.applyMatrix4(within(matrix, x, y, 0));
  return mesh;
};
// The toggles, breakers and dial rims of a switch panel w by h, standing on its face at `matrix`.
function fitted(still, w, h, { seed, foot }, matrix, { bat, collar, button, rim }) {
  const [x, y] = [(px) => px - w / 2, (py) => h / 2 - py];
  for (const p of plates(w, h, seed, foot)) {
    const cy = p.kind === 'dial' ? p.y + p.h * 0.45 : p.y + p.h * 0.5;
    if (p.kind === 'dial') rimAt(still, matrix, x(p.x + p.w / 2), y(cy), Math.min(p.w, p.h) * 0.35, rim);
    else if (p.kind === 'toggles') {
      p.up.forEach((up, i) => {
        const spot = within(matrix, x(p.x + p.w * (0.22 + i * 0.28)), y(cy), 0);
        still.add(place(new THREE.Mesh(COLLAR, collar), spot));
        still.add(place(new THREE.Mesh(BAT, bat), spot.clone().multiply(new THREE.Matrix4().makeRotationX(up ? -0.5 : 0.5))));
      });
    } else for (let i = 0; i < 2; i += 1) still.add(place(new THREE.Mesh(BUTTON, button), within(matrix, x(p.x + p.w * (0.33 + i * 0.34)), y(cy), 0)));
  }
}

// A round dial: black face, white ticks, a needle at `turn` of its sweep, its name under the hub.
function dial(pen, cx, cy, r, turn, name = '') {
  pen.fillStyle = '#3A3F45';
  pen.beginPath();
  pen.arc(cx, cy, r * 1.12, 0, TAU);
  pen.fill();
  pen.fillStyle = '#0D0F11';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#E6E6DE';
  pen.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i <= 10; i += 1) {
    const a = PI * 0.75 + (i / 10) * PI * 1.5;
    const k = i % 5 === 0 ? 0.72 : 0.82;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k);
    pen.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    pen.stroke();
  }
  const a = PI * 0.75 + turn * PI * 1.5;
  pen.strokeStyle = '#F4E6B8';
  pen.lineWidth = Math.max(1.5, r * 0.08);
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  pen.stroke();
  if (name) words(pen, name, cx, cy + r * 0.45, r * 1.2, r * 0.28, { align: 'center', color: '#C8CCD0' });
}

///////////////
// The live displays
///////////////

const PHASES = { docked: 'ON BERTH', lift: 'LIFT', jump: 'SURVEY RUN', vortex: 'SURVEY RUN', drop: 'INSERTION', orbit: 'IN ORBIT', land: 'LANDING' };

// The survey's values for the chart table, from what the ship is doing: they change in flight.
export function readings(drive = {}, t = 0) {
  const phase = drive.phase ?? 'docked';
  const flight = Math.min(1, Math.max(0, drive.flight ?? 0));
  const orbit = phase === 'orbit' || drive.outside === 'orbit';
  const run = phase === 'jump' || phase === 'vortex';
  const alt = orbit ? 412 + 3 * Math.sin(t * 0.05) : run ? 40 + 180 * flight + 6 * Math.sin(t * 0.7) : 0.12 * flight;
  const speed = orbit ? 7.66 : run ? 2.4 + 1.8 * flight : 0.06 * flight;
  const heading = (12 + (phase === 'docked' ? 0 : 40 * Math.sin(t * 0.08) * flight) + 360) % 360;
  return {
    phase: PHASES[phase] ?? phase.toUpperCase(),
    alt: alt < 1 ? `${Math.round(alt * 1000)} M` : `${alt.toFixed(1)} KM`,
    speed: `${speed.toFixed(2)} KM/S`,
    heading: String(Math.round(heading)).padStart(3, '0'),
    swath: phase === 'docked' ? 'SWATH OFF' : `SWATH ${(1.2 + 6 * flight * (orbit ? 4 : 1)).toFixed(1)} KM`,
    range: orbit ? 'RNG 200 KM' : run ? 'RNG 40 KM' : 'RNG 2 KM',
    track: phase === 'docked' ? 0 : (t * 0.012 + flight * 0.25) % 1,
    sessions: drive.sessions?.length ?? 0,
  };
}

// The chart table's display: the survey chart (a grid, the coast's contours, the survey's lanes and
// the ship along them) and, at the starboard end, the scope with its rings and returns; the values
// of the moment along the foot.
function drawChart(pen, w, h, r) {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  const cw = w * 0.66;
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = 1;
  for (let i = 1; i < 12; i += 1) {
    pen.beginPath();
    pen.moveTo((cw * i) / 12, 0);
    pen.lineTo((cw * i) / 12, h * 0.82);
    pen.stroke();
  }
  for (let j = 1; j < 5; j += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * 0.82 * j) / 5);
    pen.lineTo(cw, (h * 0.82 * j) / 5);
    pen.stroke();
  }
  for (let c = 0; c < 5; c += 1) {
    pen.strokeStyle = c === 0 ? '#C9B27A' : `rgba(124, 203, 255, ${0.75 - c * 0.12})`;
    pen.lineWidth = c === 0 ? 2.5 : 1.2;
    pen.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const u = i / 48;
      const yy = h * (0.12 + c * 0.13) + h * 0.07 * Math.sin(u * 7 + c * 1.3) + h * 0.04 * Math.sin(u * 17 + c);
      if (i === 0) pen.moveTo(u * cw, yy);
      else pen.lineTo(u * cw, yy);
    }
    pen.stroke();
  }
  const lanes = 5;
  const lane = (s) => {
    const k = Math.min(lanes - 1e-6, s * lanes);
    const i = Math.floor(k);
    const f = k - i;
    return [cw * (0.12 + 0.76 * (i % 2 ? 1 - f : f)), h * (0.18 + i * 0.13)];
  };
  pen.setLineDash?.([6, 5]);
  pen.strokeStyle = 'rgba(255, 182, 39, 0.65)';
  pen.lineWidth = 1.5;
  pen.beginPath();
  for (let i = 0; i <= 100; i += 1) {
    const [x, y] = lane(i / 100);
    if (i === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.stroke();
  pen.setLineDash?.([]);
  pen.strokeStyle = SCREEN.green;
  pen.lineWidth = 3;
  pen.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const [x, y] = lane((r.track * i) / 40);
    if (i === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  pen.stroke();
  const [sx, sy] = lane(r.track);
  pen.fillStyle = '#FFFFFF';
  pen.beginPath();
  pen.arc(sx, sy, 5, 0, TAU);
  pen.fill();
  words(pen, 'SURVEY CHART', 8, h * 0.06, cw * 0.4, h * 0.07, { color: SCREEN.dim });
  words(pen, r.range, cw - 8, h * 0.06, cw * 0.3, h * 0.07, { color: SCREEN.dim, align: 'right' });
  const [cx, cy, rr] = [w * 0.84, h * 0.43, h * 0.38];
  pen.fillStyle = '#04120A';
  pen.beginPath();
  pen.arc(cx, cy, rr, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(109, 255, 168, 0.45)';
  pen.lineWidth = 1;
  for (const k of [0.33, 0.66, 1]) {
    pen.beginPath();
    pen.arc(cx, cy, rr * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - rr, cy);
  pen.lineTo(cx + rr, cy);
  pen.moveTo(cx, cy - rr);
  pen.lineTo(cx, cy + rr);
  pen.stroke();
  for (let i = 0; i < 9; i += 1) {
    const a = hash(i * 5 + 1) * TAU;
    const d = rr * (0.25 + 0.7 * hash(i * 5 + 2));
    pen.fillStyle = `rgba(109, 255, 168, ${0.35 + 0.6 * hash(i + Math.floor(r.track * 40))})`;
    pen.fillRect(cx + Math.cos(a) * d - 2, cy + Math.sin(a) * d - 2, 4, 4);
  }
  pen.fillStyle = '#0B1A26';
  pen.fillRect(0, h * 0.84, w, h * 0.16);
  const cells = [r.phase, `ALT ${r.alt}`, `SPD ${r.speed}`, `HDG ${r.heading}`, r.swath, `SESSIONS ${r.sessions}`];
  cells.forEach((cell, i) => {
    const x = (w * i) / cells.length;
    words(pen, cell, x + w / cells.length / 2, h * 0.92, (w / cells.length) * 0.9, h * 0.1, { color: i === 0 ? SCREEN.amber : SCREEN.caption, align: 'center' });
  });
}

// The scanner's waterfall: each tick the returns so far move down and a new row of them is laid
// along the top; a target's trace wanders across it, brighter in flight.
const HEAT = ['#020814', '#06264A', '#0B5D86', '#1FA9B8', '#8FE3A0', '#F4E16A', '#FF8A3A'];
const WATER = [256, 160];
function scrollWater(pen, canvas, row, flight) {
  const [w, h] = WATER;
  pen.drawImage?.(canvas, 0, 0, w, h - 3, 0, 3, w, h - 3);
  const track = w * (0.5 + 0.3 * Math.sin(row * 0.031) + 0.08 * Math.sin(row * 0.11));
  const second = w * (0.22 + 0.1 * Math.sin(row * 0.017 + 2));
  for (let x = 0; x < w; x += 4) {
    let v = 0.25 * hash(x * 0.37 + row * 13.1) + 0.12 * hash(x + row);
    v += (0.55 + 0.35 * flight) * Math.exp(-(((x - track) / 7) ** 2));
    v += 0.35 * flight * Math.exp(-(((x - second) / 10) ** 2));
    pen.fillStyle = HEAT[Math.min(HEAT.length - 1, Math.floor(v * HEAT.length))];
    pen.fillRect(x, 0, 4, 3);
  }
}
function drawScanner(pen, w, h, water, r) {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.drawImage?.(water, w * 0.04, h * 0.14, w * 0.92, h * 0.72);
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.04, h * 0.14, w * 0.92, h * 0.72);
  words(pen, 'SCANNER  WATERFALL', w * 0.05, h * 0.07, w * 0.6, h * 0.08, { color: SCREEN.caption });
  words(pen, r.range, w * 0.95, h * 0.07, w * 0.3, h * 0.07, { color: SCREEN.dim, align: 'right' });
  for (let i = 0; i <= 4; i += 1) words(pen, `${i * 10}`, w * (0.06 + (0.88 * i) / 4), h * 0.93, w * 0.1, h * 0.06, { color: SCREEN.dim, align: 'center' });
}

// The screen on the arm: the ground's profile passing under the ship, and the camera's state.
function drawProfile(pen, w, h, t, r, flying) {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = 1;
  for (let j = 1; j < 5; j += 1) {
    pen.beginPath();
    pen.moveTo(0, h * (0.15 + j * 0.15));
    pen.lineTo(w, h * (0.15 + j * 0.15));
    pen.stroke();
  }
  const shift = flying ? t * 18 : 0;
  pen.fillStyle = 'rgba(31, 169, 184, 0.35)';
  pen.strokeStyle = SCREEN.blue;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) {
    const s = (x + shift) * 0.02;
    pen.lineTo(x, h * (0.62 + 0.1 * Math.sin(s) + 0.06 * Math.sin(s * 2.7 + 1) + 0.03 * Math.sin(s * 7.1)));
  }
  pen.lineTo(w, h);
  pen.closePath();
  pen.fill();
  pen.stroke();
  words(pen, 'PROFILE  BELLY CAMERA', w * 0.04, h * 0.08, w * 0.62, h * 0.09, { color: SCREEN.caption });
  words(pen, `ALT ${r.alt}`, w * 0.96, h * 0.08, w * 0.28, h * 0.08, { color: SCREEN.amber, align: 'right' });
  pen.fillStyle = flying ? '#FF5A36' : '#4A5056';
  pen.beginPath();
  pen.arc(w * 0.06, h * 0.22, h * 0.03, 0, TAU);
  pen.fill();
  words(pen, flying ? 'REC' : 'STANDBY', w * 0.1, h * 0.22, w * 0.3, h * 0.07, { color: SCREEN.dim });
}

// The attitude ball's skin: sky over ground, a horizon, a ladder of pitch lines, headings.
function drawBall(pen, w, h) {
  pen.fillStyle = '#E8E6DC';
  pen.fillRect(0, 0, w, h / 2);
  pen.fillStyle = '#1A1A1C';
  pen.fillRect(0, h / 2, w, h / 2);
  pen.fillStyle = '#E0612C';
  pen.fillRect(0, h / 2 - 2, w, 4);
  pen.strokeStyle = '#7A7A80';
  pen.lineWidth = 2;
  for (let i = 1; i < 6; i += 1) {
    for (const s of [-1, 1]) {
      const y = h / 2 + (s * i * h) / 14;
      for (let k = 0; k < 4; k += 1) {
        pen.beginPath();
        pen.moveTo((w * k) / 4 + w * 0.08, y);
        pen.lineTo((w * k) / 4 + w * 0.17, y);
        pen.stroke();
      }
    }
  }
  for (let k = 0; k < 12; k += 1) words(pen, String(k * 3).padStart(2, '0'), (w * k) / 12 + 4, h * 0.44, w / 14, h * 0.05, { color: '#3A3A40' });
}

// A canvas drawn now and again as the room runs, shown on a flat display w by h at `matrix`.
function display(parent, w, h, px, matrix, name) {
  const texture = canvasTex(px[0], px[1], () => {});
  const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  made.name = name;
  parent.add(place(made, matrix));
  return { mesh: made, texture, pen: texture.image.getContext('2d'), w: px[0], h: px[1] };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.dome;
  const mats = surfaces();
  const own = {
    chair: made('#A9AFB5', 'hide', { rough: 0.7 }),                          // the helm chair's grey vinyl
    stitch: made('#8E959B', 'hide', { rough: 0.75 }),                        // the shell its ribs are sewn to
    web: made('#34445E', 'cloth', { rough: 0.9 }),                           // the harness
    tan: made('#9C7A52', 'hide', { rough: 0.8 }),                            // padded grips and cushions
    white: made('#EDEDE8', 'enamel', { rough: 0.5 }),                        // the scratch panes' bars
    metal: made('#B4BAC0', 'brushed', { rough: 0.35, metal: 0.7 }),          // bolts, buckles, fittings
    bolt: made('#6C7178', 'brushed', { rough: 0.75, metal: 0.25 }),          // the frames' bolt heads, dull mid grey
    lens: made('#24282D', 'enamel', { rough: 0.3, metal: 0.5 }),             // the camera's lens
    body: made('#454B53', 'enamel', { rough: 0.5, metal: 0.35 }),            // the camera's body, lighter than its lens
    bat: made('#E4E4DC', 'enamel', { rough: 0.35, metal: 0.3 }),             // the switches' bats
    button: made('#1C1F22', 'enamel', { rough: 0.45 }),                      // the breakers
    door: made('#C2C4BD', 'enamel', { rough: 0.55 }),                        // the stowage lockers' doors
    scratch: basic('#D8E8F4', { opacity: 0.07, fog: false, depthWrite: false, side: THREE.DoubleSide }),
    sweep: basic(LAMPS.green, { opacity: 0.55, additive: true, fog: false }),
    green: lit(LAMPS.green),
    amber: lit(LAMPS.amber),
    blue: lit(LAMPS.blue),
    dim: lit(LAMPS.dim),
    blinkA: lit(LAMPS.amber),
    blinkG: lit(LAMPS.green),
  };
  const still = new THREE.Group();
  const paper = sheet();
  const at = (x, y, z, normal = [0, 0, 1], up = [0, 1, 0]) => basis([x, y, z], normal, up);
  const toEye = (x, y, z) => [EYE[0] - x, EYE[1] - y, EYE[2] - z];
  const stand = (mesh, matrix) => still.add(place(mesh, matrix));
  const loose = () => new THREE.Group();
  // A switch panel: its drawn plate and what stands on it.
  const board = { bat: own.bat, collar: own.metal, button: own.button, rim: mats.frame };
  const switchPanel = (w, h, draw, matrix, ppm) => {
    paper.panel(still, w, h, draw, matrix, ppm, 0.006);
    fitted(still, w, h, draw, within(matrix, 0, 0, 0.006), board);
  };
  // A latch let into a locker's door, and a door of its own with one: w by h at `matrix`.
  const locker = (w, h, matrix, deep, latch) => {
    stand(plate(loose(), w, h, 0.025, deep, own.door), matrix);
    stand(box(loose(), 0.11, 0.034, 0.008, mats.dark, 0, latch, deep), matrix);
    stand(box(loose(), 0.085, 0.013, 0.012, own.metal, 0, latch, deep + 0.004), matrix);
  };

  ///////////////
  // The shell
  ///////////////

  // The floor, round the well's hatch and the viewsight; the side walls up the sloping front to the
  // back, with seams and a handrail; the back wall; the ceiling round the dome's foot.
  const ground = new THREE.Shape([[-IN, -HOUSING.foot], [IN, -HOUSING.foot], [IN, -AFT], [-IN, -AFT]].map(([x, s]) => new THREE.Vector2(x, s)));
  ground.holes.push(moved(rounded(W.x[1] - W.x[0], W.z[0] - W.z[1], 0.06), 0, -(W.z[0] + W.z[1]) / 2));
  ground.holes.push(new THREE.Path(disc(0.17).getPoints(24).map((p) => new THREE.Vector2(p.x + VIEW[0], p.y - VIEW[2]))));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(ground, 6).rotateX(-PI / 2), mats.carpet);
  floor.position.y = F;
  still.add(floor);
  const profile = [[HOUSING.foot, 0], [HOUSING.brow, RISE], [AFT, RISE], [AFT, 0]];
  for (const s of [-1, 1]) {
    const side = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(s > 0 ? z : -z, y)));
    side.holes.push(moved(rounded(SIDEPANE.w, SIDEPANE.h, SIDEPANE.r), s > 0 ? SIDEPANE.z : -SIDEPANE.z, SIDEPANE.y - F));
    stand(new THREE.Mesh(new THREE.ShapeGeometry(side), mats.liner), at(s * IN, F, 0, [-s, 0, 0]));
    // The side window through it, lined out to the housing's skin and framed in black.
    const deep = HOUSING.half - IN;
    const [wz, wy, ww, wh] = [SIDEPANE.z, SIDEPANE.y, SIDEPANE.w, SIDEPANE.h];
    stand(frame(loose(), ww - 0.02, wh - 0.02, SIDEPANE.r - 0.01, 0.012, deep, mats.liner), at(s * HOUSING.half, wy, wz, [-s, 0, 0]));
    stand(frame(loose(), ww, wh, SIDEPANE.r, 0.06, 0.031, mats.frame, 0, 0, 0, 8), at(s * IN, wy, wz, [-s, 0, 0]));
    for (const z of [-3.9, -4.52]) box(still, 0.006, RISE - 0.1, 0.014, mats.seam, s * (IN - 0.003), F + RISE / 2, z);
    box(still, 0.006, 0.014, -3.6 - AFT, mats.seam, s * (IN - 0.003), F + 1.62, (AFT - 3.6) / 2);
    rail(still, [[s * (IN - 0.07), F + 1.35, -4.75], [s * (IN - 0.07), F + 1.35, AFT + 0.3]], 0.017, mats.hatch);
    for (const z of [-4.75, -5.75, AFT + 0.3]) bar(still, [s * (IN - 0.07), F + 1.35, z], [s * IN, F + 1.35, z], 0.022, mats.hatch);
  }
  // The padding between the ribs, in puffed panels: [middle, height over the floor, length, tall]
  // along each side wall, then across the back one, under its lockers and over them.
  const pads = [[-4.92, 0.68, 0.38, 1.2], [-5.77, 0.36, 1.1, 0.58], [-5.77, 1.265, 1.1, 0.09], [-6.59, 0.56, 0.3, 0.98], [-6.59, 1.58, 0.3, 0.42], [-6.03, 1.6, 0.56, 0.42]];
  for (const s of [-1, 1]) for (const [z, y, long, tall] of pads) stand(box(loose(), long, tall, 0.03, mats.liner, 0, 0, -0.003, 0.014), at(s * IN, F + y, z, [-s, 0, 0]));
  for (const x of [-0.82, 0, 0.82]) stand(box(loose(), 0.78, 0.38, 0.03, mats.liner, 0, 0, -0.003, 0.014), at(x, F + 0.25, AFT));
  stand(box(loose(), 0.9, 0.3, 0.03, mats.liner, 0, 0, -0.003, 0.014), at(0, F + 1.7, AFT));
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(IN * 2, RISE), mats.liner);
  backWall.position.set(0, F + RISE / 2, AFT);
  still.add(backWall);
  rail(still, [[-1.2, F + 1.5, AFT + 0.07], [1.2, F + 1.5, AFT + 0.07]], 0.017, mats.hatch);
  for (const x of [-1.2, 0, 1.2]) bar(still, [x, F + 1.5, AFT + 0.07], [x, F + 1.5, AFT], 0.022, mats.hatch);
  const lid = new THREE.Shape([[-IN, HOUSING.brow], [IN, HOUSING.brow], [IN, AFT], [-IN, AFT]].map(([x, z]) => new THREE.Vector2(x, z)));
  lid.holes.push(new THREE.Path(Array.from({ length: DOME.sides }, (_, k) => new THREE.Vector2(...corner(k, R0)))));
  const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(lid).rotateX(PI / 2), mats.liner);
  ceiling.position.y = ROOF;
  still.add(ceiling);

  // The sloping front face round the three forward windows, each in a thick black bolted frame, and
  // the dark sill shelf along their foot.
  const FRONT = basis([0, F, HOUSING.foot], FACE_IN, FACE_UP);
  const face = new THREE.Shape([[-IN, 0], [IN, 0], [IN, SLANT], [-IN, SLANT]].map(([u, v]) => new THREE.Vector2(u, v)));
  for (const [u0, u1] of PANES) {
    const o = { w: u1 - u0, h: HEAD - SILL, u: (u0 + u1) / 2, v: (SILL + HEAD) / 2 };
    face.holes.push(moved(rounded(o.w, o.h, 0.07), o.u, o.v));
    stand(frame(loose(), o.w, o.h, 0.07, 0.08, 0.06, mats.frame, o.u, o.v, 0, 9), FRONT);
    bolts(still, moved(rounded(o.w + 0.08, o.h + 0.08, 0.11), o.u, o.v), 0.13, 0.065, FRONT, own.bolt);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(rounded(o.w + 0.02, o.h + 0.02, 0.08)), mats.glass);
    glass.position.set(o.u, o.v, -0.015);
    glass.name = 'trident-forward-window';
    glass.userData.outside = 'window';
    zone.add(place(glass, FRONT));
  }
  stand(new THREE.Mesh(new THREE.ShapeGeometry(face), mats.panel), FRONT);
  const shelf = frontAt(HOUSING.sill - 0.01);
  box(still, IN * 2, 0.025, shelf - LAYOUT.dome.z[0], mats.panelDark, 0, HOUSING.sill - 0.022, (shelf + LAYOUT.dome.z[0]) / 2);

  ///////////////
  // The dome overhead
  ///////////////

  // Each side of the drum, k = 0 the forward-port one, on round to port: its frame of the room, the
  // window in it, the frame round the window, the glass, the scratch pane with its bars and seams,
  // the bolts, the label, the handrail and a padded grip along its foot, the rib at its corner.
  const half = (v) => R0 / 2 - ((R0 - R1) / 2) * (v / DRUM);
  const windowAt = (grow = 0) => {
    const [v0, v1] = [MARGIN.foot - grow, DRUM - MARGIN.top + grow];
    const [b, t] = [half(v0) - MARGIN.side + grow, half(v1) - MARGIN.side + grow];
    return [[-b, v0], [b, v0], [t, v1], [-t, v1]];
  };
  const sides = [];
  const handrail = [];
  for (let k = 0; k < DOME.sides; k += 1) {
    const m = ((k + 1) * TAU) / DOME.sides;
    const out = [Math.sin(m), 0, Math.cos(m)];
    const foot = [DX + A0 * out[0], ROOF, DZ + A0 * out[2]];
    const head = [DX + A1 * out[0], DOME.top, DZ + A1 * out[2]];
    const up = new THREE.Vector3(...head).sub(new THREE.Vector3(...foot)).normalize();
    const inward = [-((DOME.top - ROOF) / DRUM) * out[0], -((A0 - A1) / DRUM), -((DOME.top - ROOF) / DRUM) * out[2]];
    const M = basis(foot, inward, up.toArray());
    sides.push({ M, inward });
    const outline = new THREE.Shape([[-R0 / 2, 0], [R0 / 2, 0], [R1 / 2, DRUM], [-R1 / 2, DRUM]].map(([x, y]) => new THREE.Vector2(x, y)));
    outline.holes.push(roundPoly(windowAt(), 0.05, new THREE.Path()));
    stand(new THREE.Mesh(cut(outline, DEEP, 0.014, { curveSegments: 3 }), mats.frame), M);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(roundPoly(windowAt(0.012), 0.05)), mats.glass);
    glass.position.z = -0.01;
    glass.name = `trident-dome-window-${k + 1}`;
    glass.userData.outside = 'window';
    zone.add(place(glass, M));
    const shield = new THREE.Mesh(new THREE.ShapeGeometry(roundPoly(windowAt(-0.01), 0.04)), own.scratch);
    shield.position.z = DEEP + 0.03;
    stand(shield, M);
    for (const v of [MARGIN.foot + 0.01, DRUM - MARGIN.top - 0.01]) stand(box(loose(), (half(v) - MARGIN.side) * 2 + 0.05, 0.035, 0.018, own.white, 0, v, DEEP + 0.035), M);
    for (const u of [-0.11, 0.11]) stand(box(loose(), 0.004, DRUM - MARGIN.foot - MARGIN.top - 0.06, 0.004, own.white, u, DRUM / 2 + (MARGIN.foot - MARGIN.top) / 2, DEEP + 0.03), M);
    bolts(still, roundPoly(windowAt(0.045), 0.08, new THREE.Path()), 0.09, DEEP, M, own.bolt);
    paper.panel(still, 0.15, 0.036, label(`WIN ${k + 1}`, { ground: '#E9E9E2' }), within(M, 0, DRUM - 0.038, DEEP + 0.002), 900);
    const railAt = (u, z) => new THREE.Vector3(u, 0.06, z).applyMatrix4(M).toArray();
    handrail.push(railAt(-(half(0.06) - 0.09), DEEP + 0.05), railAt(half(0.06) - 0.09, DEEP + 0.05));
    for (const u of [-0.41, 0.41]) bar(still, railAt(u, DEEP + 0.05), railAt(u, DEEP), 0.02, mats.hatch);
    if (k % 2 === 0) stand(box(loose(), 0.26, 0.075, 0.07, own.tan, 0, 0.06, DEEP + 0.05, 0.032), M);
    const pull = ([x, z], y, r) => [x - (x - DX) * (0.05 / r), y, z - (z - DZ) * (0.05 / r)];
    bar(still, pull(corner(k + 1, R0), ROOF + 0.01, R0), pull(corner(k + 1, R1), DOME.top - 0.01, R1), 0.06, mats.frame);
  }
  // The rail's ends taken in order round the drum, so it runs round the foot and never across it.
  handrail.sort((a, b) => Math.atan2(a[0] - DX, a[2] - DZ) - Math.atan2(b[0] - DX, b[2] - DZ));
  handrail.push(handrail[0]);
  rail(still, handrail, 0.018, mats.hatch);

  // The top: a flat plate round the round top window, the window's own thick ring, two rings of
  // bolts, its label, and tan cushions strapped along the ring's aft side (frames 32, 33).
  const top = new THREE.Shape(Array.from({ length: DOME.sides }, (_, k) => new THREE.Vector2(corner(k, R1)[0] - DX, corner(k, R1)[1] - DZ)));
  top.holes.push(disc(DOME.crown + DOME.frame));
  const plateTop = new THREE.Mesh(new THREE.ShapeGeometry(top, 12).rotateX(PI / 2), mats.frame);
  plateTop.position.set(DX, DOME.top, DZ);
  still.add(plateTop);
  const crownRing = new THREE.Shape();
  crownRing.absarc(0, 0, DOME.crown + DOME.frame, 0, TAU, false);
  crownRing.holes.push(disc(DOME.crown));
  const ring = new THREE.Mesh(cut(crownRing, DEEP, 0.016, { curveSegments: 24 }).rotateX(PI / 2), mats.frame);
  ring.position.set(DX, DOME.top, DZ);
  still.add(ring);
  const crown = new THREE.Mesh(new THREE.CircleGeometry(DOME.crown + 0.01, 40).rotateX(PI / 2), mats.glass);
  crown.position.set(DX, DOME.top + 0.005, DZ);
  crown.name = 'trident-dome-top';
  crown.userData.outside = 'window';
  zone.add(crown);
  const crownShield = new THREE.Mesh(new THREE.CircleGeometry(DOME.crown - 0.01, 32).rotateX(PI / 2), own.scratch);
  crownShield.position.set(DX, DOME.top - DEEP - 0.03, DZ);
  still.add(crownShield);
  for (const [r, n, y] of [[DOME.crown + 0.045, 28, DOME.top - DEEP], [DOME.crown + 0.17, 30, DOME.top]]) {
    for (let i = 0; i < n; i += 1) {
      const made = new THREE.Mesh(BOLT_DOWN, own.bolt);
      made.position.set(DX + r * Math.cos((i / n) * TAU), y - 0.005, DZ + r * Math.sin((i / n) * TAU));
      still.add(made);
    }
  }
  paper.panel(still, 0.16, 0.04, label('TOP WIN 7', { ground: '#E9E9E2' }), at(DX, DOME.top - 0.004, DZ - 0.63, [0, -1, 0], [0, 0, -1]), 900);
  for (const [x, z, turn] of [[-0.3, -0.42, 0.5], [0.05, -0.53, 0], [0.38, -0.4, -0.55]]) {
    const pad = box(still, 0.24, 0.07, 0.15, own.tan, DX + x, DOME.top - 0.05, DZ + z, 0.033);
    pad.rotation.y = turn;
  }

  // The overhead strip under the ceiling ahead of the dome: a switch panel sloping toward the pilot
  // from its low forward edge, which carries a lit strip that floods the chart table.
  const stripLow = 6.09;
  const strip = roundPoly([[-HOUSING.brow, ROOF], [-HOUSING.brow, stripLow], [3.4, ROOF]], 0.012);
  const housing = new THREE.Mesh(cut(strip, 1.5, 0.01, { both: true, curveSegments: 3 }).rotateY(PI / 2), mats.panel);
  housing.position.x = -0.75;
  still.add(housing);
  const down = new THREE.Vector3(0, -(3.4 + HOUSING.brow), -(ROOF - stripLow)).normalize();
  const along = new THREE.Vector3(0, ROOF - stripLow, -(3.4 + HOUSING.brow)).normalize();
  const overhead = at(0, (ROOF + stripLow) / 2 + down.y * 0.004, (HOUSING.brow - 3.4) / 2 + down.z * 0.004, down.toArray(), along.toArray());
  switchPanel(1.44, 0.37, panelOf(21, 'OVHD  LIGHTS  COMM  SURVEY POWER', ['FLOOD', 'CABIN', 'COMM 1', 'COMM 2', 'SENS', 'DISH']), overhead, 520);
  box(still, 1.4, 0.016, 0.02, own.dim, 0, stripLow - 0.004, HOUSING.brow - 0.012);
  for (let i = 0; i < 8; i += 1) stand(box(loose(), 0.022, 0.012, 0.012, [own.green, own.amber, own.green, own.blue][i % 4], 0, 0, 0), within(overhead, -0.56 + i * 0.16, -0.14, 0.012));

  ///////////////
  // The chart table
  ///////////////

  // Its body, its top with a rim, the face toward the pilot with its drawers; the display drawn
  // live, the scope's sweep turning over it.
  const [tz0, tz1] = TABLE.z;
  const mid = (tz0 + tz1) / 2;
  box(still, TABLE.x * 2, TOP - F - 0.02, tz0 - tz1, mats.panel, 0, (F + TOP - 0.02) / 2, mid);
  box(still, TABLE.x * 2 + 0.02, 0.02, tz0 - tz1 + 0.02, mats.panelDark, 0, TOP - 0.01, mid, 0.009);
  box(still, SHOW.w + 0.05, 0.012, SHOW.h + 0.05, mats.frame, SHOW.x, TOP + 0.006, SHOW.z);
  // Three drawers with their pulls, the table's name, and a louvre of vents under them.
  const front = at(0, (F + TOP) / 2 - 0.02, tz1, [0, 0, -1]);
  const tall = TOP - F - 0.08;
  for (let i = 0; i < 3; i += 1) {
    const [x, y] = [(i - 1) * 0.45, tall * 0.23];
    stand(plate(loose(), 0.42, tall * 0.4, 0.018, 0.012, mats.panel, x, y, 0), front);
    stand(box(loose(), 0.17, 0.036, 0.008, mats.dark, x, y, 0.012), front);
    stand(box(loose(), 0.145, 0.015, 0.014, own.metal, x, y, 0.017), front);
  }
  paper.panel(still, 0.36, 0.036, label('CHART TABLE', { ground: '#2A2E33', ink: '#E8E8E0', rule: false }), within(front, 0, -tall * 0.05, 0), 700);
  stand(plate(loose(), 1.28, tall * 0.32, 0.02, 0.004, mats.dark, 0, -tall * 0.27, 0), front);
  for (let i = 0; i < 5; i += 1) {
    const slat = box(loose(), 1.22, 0.02, 0.012, mats.panel, 0, 0, 0);
    slat.rotation.x = 0.6;
    stand(slat, within(front, 0, -tall * 0.27 + (i - 2) * 0.026, 0.006));
  }
  const chart = display(zone, SHOW.w, SHOW.h, [672, 204], at(SHOW.x, TOP + 0.013, SHOW.z, [0, 1, 0], [0, 0, 1]), 'trident-chart-display');
  const scope = new THREE.Group();
  scope.position.set(SHOW.x - (0.84 - 0.5) * SHOW.w, TOP + 0.015, SHOW.z + (0.5 - 0.43) * SHOW.h);
  orient(scope, [0, 1, 0], [0, 0, 1]);
  const reach = 0.38 * SHOW.h;
  const wedge = new THREE.BufferGeometry();
  wedge.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, reach, 0, 0, reach * Math.cos(0.35), reach * Math.sin(0.35), 0], 3));
  const sweep = new THREE.Mesh(wedge, own.sweep);
  sweep.name = 'trident-scope-sweep';
  scope.add(sweep);
  zone.add(scope);
  hitBox(zone, 'trident-chart', SHOW.w, 0.3, SHOW.h + 0.1, SHOW.x, TOP + 0.1, SHOW.z);
  // Along its near edge: the trackball, the reply keypad, the range knobs and their names.
  const edge = tz1 + 0.045;
  cyl(still, 0.042, 0.046, 0.012, mats.frame, 0.08, TOP + 0.006, edge, 28);
  ball(still, 0.028, own.lens, 0.08, TOP - 0.003, edge, 20, 12, false);
  const keypad = new THREE.Group();
  keypad.position.set(-0.27, TOP, edge);
  box(keypad, 0.16, 0.014, 0.075, mats.frame, 0, 0.007, 0);
  // Fifteen moulded keys, each with its own mark.
  const caps = new THREE.Group();
  ['1', '2', '3', '4', 'SEND', '5', '6', '7', '8', 'CLR', '9', '0', '.', '-', 'ENT'].forEach((name, i) => {
    const ground = name === 'SEND' ? '#3F8A5A' : name === 'CLR' ? '#9A4A3A' : '#C9CDD1';
    const cap = (pen, w, h) => {
      pen.fillStyle = ground;
      pen.fillRect(0, 0, w, h);
      words(pen, name, w / 2, h * 0.52, w * 0.8, h * 0.62, { align: 'center', color: name === 'SEND' || name === 'CLR' ? '#F2F2EC' : '#14171C' });
    };
    paper.panel(caps, 0.0255, 0.018, cap, at(0.0584 - (i % 5) * 0.0292, 0.0135, 0.0205 - Math.floor(i / 5) * 0.0205, [0, 1, 0], [0, 0, 1]), 1600, 0.006);
  });
  gather(keypad, caps, 'trident-keypad-cap');
  keypad.name = 'trident-keypad-keys';
  zone.add(keypad);
  hitBox(zone, 'trident-keypad', 0.2, 0.1, 0.12, -0.27, TOP + 0.04, edge);
  [0.22, 0.3, 0.38].forEach((x, i) => {
    cyl(still, 0.017, 0.019, 0.022, mats.frame, x, TOP + 0.011, edge, 20);
    box(still, 0.004, 0.004, 0.016, own.white, x + 0.004 * (i - 1), TOP + 0.023, edge);
  });
  paper.panel(still, 0.2, 0.022, label('RANGE  GAIN  SWEEP', { ground: '#2A2E33', ink: '#E8E8E0', rule: false }), at(0.3, TOP + 0.002, edge - 0.035, [0, 1, 0], [0, 0, 1]), 900);
  // The paper chart clipped on the port wing with a pencil and dividers; buttons on the other wing.
  paper.panel(still, 0.19, 0.34, (pen, w, h) => {
    pen.fillStyle = '#EDE7D6';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(80, 110, 140, 0.35)';
    pen.lineWidth = 1;
    for (let i = 1; i < 8; i += 1) {
      pen.beginPath();
      pen.moveTo((w * i) / 8, 0);
      pen.lineTo((w * i) / 8, h);
      pen.moveTo(0, (h * i) / 8);
      pen.lineTo(w, (h * i) / 8);
      pen.stroke();
    }
    for (let c = 0; c < 6; c += 1) {
      pen.strokeStyle = c === 0 ? '#8A6A3A' : '#5A86A8';
      pen.lineWidth = c === 0 ? 2.5 : 1.2;
      pen.beginPath();
      for (let i = 0; i <= 30; i += 1) {
        const y = (i / 30) * h;
        const x = w * (0.15 + c * 0.13) + w * 0.06 * Math.sin(i * 0.4 + c);
        if (i === 0) pen.moveTo(x, y);
        else pen.lineTo(x, y);
      }
      pen.stroke();
    }
    for (let i = 0; i < 14; i += 1) words(pen, String(Math.round(10 + hash(i) * 80)), w * (0.2 + 0.7 * hash(i * 3 + 1)), h * (0.1 + 0.8 * hash(i * 3 + 2)), w * 0.14, h * 0.035, { color: '#3A4A5A', align: 'center', weight: 600 });
    pen.strokeStyle = '#C83A2A';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w * 0.2, h * 0.85);
    pen.lineTo(w * 0.75, h * 0.2);
    pen.stroke();
    words(pen, 'SHEET 7  SOUNDINGS', w * 0.5, h * 0.95, w * 0.9, h * 0.04, { align: 'center', color: '#3A4A5A' });
  }, at(0.585, TOP + 0.003, mid, [0, 1, 0], [0, 0, 1]), 700);
  box(still, 0.17, 0.012, 0.02, mats.frame, 0.585, TOP + 0.008, tz0 - 0.03);
  const pencil = cyl(still, 0.004, 0.004, 0.15, mats.handle, 0.56, TOP + 0.008, mid - 0.02, 8);
  pencil.rotation.set(PI / 2, 0, 0.4);
  for (const s of [-1, 1]) bar(still, [0.64, TOP + 0.006, mid + 0.09], [0.64 + s * 0.025, TOP + 0.006, mid - 0.06], 0.005, own.metal);
  paper.panel(still, 0.16, 0.3, (pen, w, h) => {
    pen.fillStyle = '#7E858C';
    pen.fillRect(0, 0, w, h);
    dial(pen, w * 0.5, h * 0.25, w * 0.3, 0.62, 'DEPTH');
    ['MARK', 'EVENT', 'FIX', 'LOG'].forEach((name, i) => {
      const y = h * (0.52 + i * 0.12);
      pen.fillStyle = i === 0 ? '#C8322A' : '#2A2E33';
      pen.fillRect(w * 0.1, y, w * 0.3, h * 0.08);
      words(pen, name, w * 0.47, y + h * 0.04, w * 0.45, h * 0.06, { color: '#F2F2EC' });
    });
  }, at(-0.6, TOP + 0.003, mid, [0, 1, 0], [0, 0, 1]), 600);

  ///////////////
  // The side consoles and their pods
  ///////////////

  // Each console: a body with its top sloping down toward the pilot, a switch panel on the top and
  // one of breakers on its inboard face; at its forward end a pod of instruments turned to the
  // seated eye. Port (+x, the pilot's left) carries the throttle quadrant and the home key and is
  // kept calm; starboard the scanner, the attitude ball and, over it, the screen on its arm.
  const pods = {};
  for (const s of [1, -1]) {
    const body = roundPoly([[K.x, F], [IN, F], [IN, K.top], [K.x, LOW]].map(([x, y]) => [s * x, y]), 0.022);
    put(still, cut(body, K.z[0] - K.z[1], 0.014, { both: true }), mats.panel, 0, 0, K.z[1]);
    const slope = new THREE.Vector3(s * (IN - K.x), K.top - LOW, 0).normalize();
    const normal = new THREE.Vector3(-s * slope.y, s * slope.x, 0);
    const centre = [(s * (IN + K.x)) / 2 + normal.x * 0.004, (K.top + LOW) / 2 + normal.y * 0.004, (K.z[0] + K.z[1]) / 2];
    const names = s > 0 ? ['JET 1', 'JET 2', 'MAIN', 'FUEL', 'GEAR', 'HATCH'] : ['SONAR', 'LIDAR', 'DISH', 'MAST', 'POD', 'PRINT'];
    switchPanel(K.z[0] - K.z[1] - 0.06, Math.hypot(IN - K.x, K.top - LOW) - 0.05, panelOf(s > 0 ? 3 : 7, s > 0 ? 'PORT  ENGINES  LIFT JETS' : 'STBD  SENSORS  SCANNER', names), at(...centre, normal.toArray(), [slope.x, slope.y, 0]));
    switchPanel(K.z[0] - K.z[1] - 0.06, LOW - F - 0.12, panelOf(s > 0 ? 11 : 13, s > 0 ? 'CIRCUIT BREAKERS  PORT' : 'CIRCUIT BREAKERS  STBD'), at(s * (K.x - 0.003), F + (LOW - F) / 2 + 0.02, (K.z[0] + K.z[1]) / 2, [-s, 0, 0]), 420);
    for (let i = 0; i < 6; i += 1) {
      const x = s * (IN - 0.06);
      box(still, 0.018, 0.01, 0.018, [own.green, own.amber, own.blue][(i + (s > 0 ? 0 : 1)) % 3], x, consoleY(x) + 0.014, K.z[1] + 0.12 + i * 0.19);
    }
    // The pod at the forward end, turned to the seated eye.
    const pc = [s * 1.3, consoleY(1.3) + 0.05, K.z[0] - 0.2];
    const look = new THREE.Vector3(...toEye(...pc));
    look.y = 0.35 * look.length();
    const pod = at(...pc, look.normalize().toArray());
    stand(box(loose(), 0.4, 0.3, 0.12, mats.panelDark, 0, 0.1, -0.06, 0.025), pod);
    stand(box(loose(), 0.44, 0.04, 0.16, mats.panelDark, 0, -0.04, -0.06, 0.016), pod);
    stand(box(loose(), 0.02, 0.012, 0.012, s > 0 ? own.blinkG : own.blinkA, 0.16, 0.225, 0.006), pod);
    pods[s > 0 ? 'port' : 'stbd'] = pod;
  }
  // The port pod: calm; a checklist card clipped on and two quiet dials.
  paper.panel(still, 0.38, 0.27, (pen, w, h) => {
    pen.fillStyle = '#6E757C';
    pen.fillRect(0, 0, w, h);
    dial(pen, w * 0.78, h * 0.3, h * 0.2, 0.3, 'FUEL');
    dial(pen, w * 0.78, h * 0.74, h * 0.2, 0.55, 'O2');
  }, within(pods.port, 0, 0.1, 0), 520);
  for (const [x, y] of [[0.106, 0.154], [0.106, 0.035]]) rimAt(still, pods.port, x, y, 0.0594, mats.frame).translateZ(0.006);
  paper.panel(still, 0.17, 0.22, (pen, w, h) => {
    pen.fillStyle = '#F4F1E6';
    pen.fillRect(0, 0, w, h);
    words(pen, 'LIFT-OFF CHECKS', w / 2, h * 0.07, w * 0.9, h * 0.06, { align: 'center', color: '#14171C' });
    const lines = ['HATCH ......... SHUT', 'PORCH ....... STOWED', 'JETS ............. ARM', 'MAINS ........... IDLE', 'GEAR ............ DOWN', 'DISH ............ STOW', 'SCANNER ......... ON', 'CHART ............ SET'];
    lines.forEach((line, i) => words(pen, line, w * 0.07, h * (0.18 + i * 0.1), w * 0.86, h * 0.05, { color: '#2A2E33', weight: 600 }));
    pen.strokeStyle = '#8A8A80';
    pen.strokeRect(2, 2, w - 4, h - 4);
  }, within(pods.port, -0.09, 0.09, 0.007), 800, 0.002);
  stand(box(loose(), 0.06, 0.02, 0.012, own.metal, -0.09, 0.2, 0.012), pods.port);
  // The starboard pod: the attitude ball in an octagonal bezel, three dials and a clock.
  const clock = (pen, w, h) => words(pen, '00:00:00', w * 0.835, h * 0.73, w * 0.24, h * 0.1, { align: 'center', color: '#FFB627' });
  const face2 = (pen, w, h) => {
    pen.fillStyle = '#6E757C';
    pen.fillRect(0, 0, w, h);
    dial(pen, w * 0.16, h * 0.3, h * 0.17, 0.45, 'ALT');
    dial(pen, w * 0.16, h * 0.74, h * 0.17, 0.2, 'RATE');
    dial(pen, w * 0.84, h * 0.3, h * 0.17, 0.7, 'HDG');
    pen.fillStyle = '#0D0F11';
    pen.fillRect(w * 0.7, h * 0.6, w * 0.27, h * 0.26);
    clock(pen, w, h);
    words(pen, 'ATTITUDE', w * 0.5, h * 0.94, w * 0.3, h * 0.07, { align: 'center', color: '#E8E8E0' });
  };
  face2.lights = clock;
  paper.panel(still, 0.38, 0.27, face2, within(pods.stbd, 0, 0.1, 0), 520);
  for (const [x, y] of [[-0.129, 0.154], [-0.129, 0.035], [0.129, 0.154]]) rimAt(still, pods.stbd, x, y, 0.0505, mats.frame).translateZ(0.006);
  const octagon = new THREE.Shape(Array.from({ length: 8 }, (_, i) => new THREE.Vector2(0.078 * Math.cos(((i + 0.5) * TAU) / 8), 0.078 * Math.sin(((i + 0.5) * TAU) / 8))));
  octagon.holes.push(disc(0.056));
  stand(new THREE.Mesh(cut(octagon, 0.027, 0.007, { curveSegments: 20 }), mats.frame), within(pods.stbd, 0, 0.1, 0.002));
  const skin = canvasTex(256, 128, drawBall);
  const attitude = new THREE.Mesh(new THREE.SphereGeometry(0.055, 32, 20), wear(new THREE.MeshStandardMaterial({ map: skin, roughness: 0.35 }), { ...CARE, ...OF.print }));
  attitude.name = 'trident-attitude-ball';
  const holder = new THREE.Group();
  holder.add(attitude);
  zone.add(place(holder, within(pods.stbd, 0, 0.1, -0.02)));
  stand(box(loose(), 0.004, 0.06, 0.004, own.amber, 0, 0.1, 0.04), pods.stbd);
  stand(box(loose(), 0.06, 0.004, 0.004, own.amber, 0, 0.1, 0.04), pods.stbd);

  // The throttle quadrant on the port console, its levers following the thrust; the home key under
  // its flipped-up guard outboard of it. Both stand on risers so that from the seat they are up in
  // the view, clear of the session card at its lower left, and answer pointing there.
  const quadrant = [1.19, consoleY(1.19) + RISER, -3.86];
  box(still, 0.22, RISER, 0.36, mats.panel, quadrant[0], quadrant[1] - RISER / 2, quadrant[2]);
  box(still, 0.2, 0.12, 0.36, mats.panelDark, quadrant[0], quadrant[1] + 0.03, quadrant[2], 0.02);
  box(still, 0.18, 0.008, 0.3, mats.frame, quadrant[0], quadrant[1] + 0.094, quadrant[2]);
  paper.panel(still, 0.17, 0.03, label('THROTTLE', { ground: '#2A2E33', ink: '#E8E8E0', rule: false }), at(quadrant[0], quadrant[1] + 0.05, quadrant[2] - 0.181, [0, 0, -1]), 900);
  const levers = [-0.055, 0, 0.055].map((dx, i) => {
    const lever = new THREE.Group();
    lever.position.set(quadrant[0] + dx, quadrant[1] + 0.09, quadrant[2]);
    box(lever, 0.016, 0.2, 0.02, own.metal, 0, 0.1, 0);
    box(lever, 0.05, 0.035, 0.045, i === 1 ? mats.red : mats.frame, 0, 0.21, 0, 0.016);
    lever.name = `trident-throttle-lever-${i + 1}`;
    zone.add(lever);
    return lever;
  });
  hitBox(zone, 'trident-throttle', 0.26, 0.36, 0.42, quadrant[0], quadrant[1] + 0.18, quadrant[2]);
  const keyAt = [1.43, consoleY(1.43) + RISER, -3.9];
  box(still, 0.14, RISER, 0.14, mats.panel, keyAt[0], keyAt[1] - RISER / 2, keyAt[2]);
  box(still, 0.12, 0.03, 0.12, mats.frame, keyAt[0], keyAt[1] + 0.015, keyAt[2]);
  const guard = box(still, 0.1, 0.012, 0.1, mats.red, keyAt[0], keyAt[1] + 0.075, keyAt[2] - 0.065);
  guard.rotation.x = -1.1;
  const key = new THREE.Group();
  key.position.set(keyAt[0], keyAt[1] + 0.03, keyAt[2]);
  cyl(key, 0.022, 0.024, 0.02, own.metal, 0, 0.01, 0, 24);
  box(key, 0.012, 0.035, 0.04, mats.handle, 0, 0.035, 0);
  key.name = 'trident-home-key-turn';
  zone.add(key);
  paper.panel(still, 0.1, 0.03, label('HOME', { ground: '#FFB627', ink: '#14171C' }), at(keyAt[0], keyAt[1] + 0.004, keyAt[2] + 0.085, [-0.287, 0.958, 0], [0, 0, 1]), 900);
  hitBox(zone, 'trident-home-key', 0.2, 0.2, 0.22, keyAt[0], keyAt[1] + 0.08, keyAt[2]);

  // The scanner on the starboard console: the waterfall on a stalk, turned upright to the seated eye.
  const scanAt = [-1.24, 5.36, -3.97];
  const scanTurn = at(...scanAt, toEye(...scanAt));
  stand(plate(loose(), 0.42, 0.37, 0.03, 0.04, mats.frame, 0, -0.01, -0.045), scanTurn);
  bar(still, [-1.3, consoleY(1.3), -4.02], new THREE.Vector3(0, -0.08, -0.04).applyMatrix4(scanTurn).toArray(), 0.04, mats.panelDark);
  const scanner = display(zone, 0.36, 0.27, [288, 216], scanTurn, 'trident-scanner-screen');
  const pool = canvasTex(WATER[0], WATER[1], (pen) => {
    pen.fillStyle = HEAT[0];
    pen.fillRect(0, 0, ...WATER);
  });
  const water = { canvas: pool.image, pen: pool.image.getContext('2d') };
  paper.panel(still, 0.16, 0.03, label('SCANNER', { ground: '#2A2E33', ink: '#E8E8E0', rule: false }), within(scanTurn, 0, -0.16, 0.002), 900);
  hitBox(zone, 'trident-scanner', 0.42, 0.34, 0.2, ...scanAt);

  ///////////////
  // The helm chair
  ///////////////

  // A suspension chair on a black pedestal: grey ribbed cushions, a headrest, armrests on posts,
  // the side-stick at the right hand; the harness lies unbuckled down the back's sides.
  box(still, 0.46, 0.03, 0.5, mats.frame, SX, F + 0.015, SZ);
  box(still, 0.3, 0.34, 0.3, mats.frame, SX, F + 0.2, SZ - 0.02);
  for (const x of [-0.08, 0.08]) paper.panel(still, 0.07, 0.05, label('CAUTION', { ground: '#E8742A', ink: '#14171C' }), at(SX + x, F + 0.25, SZ + 0.131), 900);
  box(still, 0.42, 0.09, 0.44, mats.panelDark, SX, F + 0.415, SZ - 0.02);
  for (const y of [F + 0.39, F + 0.43]) box(still, 0.44, 0.012, 0.46, mats.dark, SX, y, SZ - 0.02);
  const pan = plate(still, 0.54, 0.48, 0.08, 0.09, own.stitch, SX, F + 0.46, SZ);
  pan.rotation.x = -PI / 2;
  for (let i = 0; i < 4; i += 1) box(still, 0.45, 0.045, 0.102, own.chair, SX, F + 0.536, SZ - 0.158 + i * 0.106, 0.02);
  const back = new THREE.Group();
  back.position.set(SX, F + 0.56, SZ - 0.14);
  back.rotation.x = -0.12;
  plate(back, 0.52, 0.74, 0.09, 0.105, own.stitch, 0, 0.4, -0.11);
  for (let i = 0; i < 6; i += 1) box(back, 0.44, 0.106, 0.045, own.chair, 0, 0.125 + i * 0.11, -0.007, 0.02);
  plate(back, 0.3, 0.2, 0.06, 0.1, own.chair, 0, 0.9, -0.1);
  box(back, 0.04, 0.1, 0.06, own.metal, 0, 0.76, -0.14);
  still.add(back);
  const backAt = (y, z) => new THREE.Vector3(0, y, z).applyEuler(back.rotation).add(back.position);
  for (const s of [-1, 1]) {
    box(still, 0.08, 0.06, 0.42, own.chair, SX + s * 0.31, F + 0.79, SZ - 0.06, 0.026);
    bar(still, [SX + s * 0.31, F + 0.56, SZ - 0.3], [SX + s * 0.31, F + 0.76, SZ - 0.22], 0.03, mats.frame);
    // The harness: a shoulder strap down each side of the back, a lap belt half with its buckle.
    const shoulder = backAt(0.72, 0.02);
    const hip = backAt(0.1, 0.02);
    strap(still, [SX + s * 0.19, shoulder.y, shoulder.z], [SX + s * 0.23, hip.y, hip.z], 0.045, 0.006, own.web, [0, 0.12, 1]);
    strap(still, [SX + s * 0.24, F + 0.563, SZ - 0.2], [SX + s * 0.1, F + 0.563, SZ + 0.1], 0.045, 0.006, own.web, [0, 1, 0]);
  }
  box(still, 0.06, 0.012, 0.045, own.metal, SX + 0.1, F + 0.568, SZ + 0.12);
  cyl(still, 0.026, 0.03, 0.035, mats.frame, SX - 0.31, F + 0.835, SZ + 0.1, 20);
  const stick = cyl(still, 0.018, 0.022, 0.13, mats.frame, SX - 0.31, F + 0.91, SZ + 0.11, 20, 0.01);
  stick.rotation.x = 0.15;
  box(still, 0.016, 0.012, 0.016, mats.red, SX - 0.31, F + 0.98, SZ + 0.125);
  hitBox(zone, 'trident-helm', 0.7, 1.3, 0.7, SX, F + 0.65, SZ);

  ///////////////
  // The viewsight
  ///////////////

  // The round window in the floor between the pilot's feet, its collar and its hood on the forward
  // side, on a bolted flange (frame 27).
  const viewGlass = new THREE.Mesh(new THREE.CircleGeometry(0.175, 28).rotateX(-PI / 2), mats.glass);
  viewGlass.position.set(VIEW[0], F + 0.004, VIEW[2]);
  viewGlass.name = 'trident-viewsight';
  viewGlass.userData.outside = 'window';
  zone.add(viewGlass);
  const annulus = (r0, r1, a0 = 0, a1 = TAU) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, r1, a0, a1, false);
    if (a1 - a0 >= TAU - 1e-6) shape.holes.push(disc(r0));
    else shape.absarc(0, 0, r0, a1, a0, true);
    return shape;
  };
  const upright = (shape, tall, material, lift = 0) => {
    const made = new THREE.Mesh(cut(shape, tall, Math.min(0.01, tall * 0.45), { curveSegments: 24 }).rotateX(-PI / 2), material);
    made.position.set(VIEW[0], F + lift, VIEW[2]);
    still.add(made);
  };
  upright(annulus(0.21, 0.3), 0.012, mats.panelDark);
  upright(annulus(0.175, 0.215), 0.07, mats.frame);
  upright(annulus(0.2, 0.23, PI * 1.1, PI * 1.9), 0.2, mats.panelDark);
  upright(annulus(0.2, 0.235, PI * 1.1, PI * 1.9), 0.012, own.metal, 0.2);
  for (let i = 0; i < 10; i += 1) {
    const made = new THREE.Mesh(BOLT_UP, own.bolt);
    made.position.set(VIEW[0] + 0.255 * Math.cos((i / 10) * TAU), F + 0.017, VIEW[2] + 0.255 * Math.sin((i / 10) * TAU));
    still.add(made);
  }

  ///////////////
  // The hatch down to the bay
  ///////////////

  // The well's frame through the slab, its red seal top and bottom, bolts; the guard rails on its
  // port, starboard and aft sides with yellow grab handles; the ladder's grab bars coming up through
  // it and its top rung; the placards.
  const wc = [(W.x[0] + W.x[1]) / 2, (W.z[0] + W.z[1]) / 2];
  const [ww, wd] = [W.x[1] - W.x[0], W.z[0] - W.z[1]];
  const slab = F - CEILING.main;
  const rim = rounded(ww + 0.2, wd + 0.2, 0.14);
  rim.holes.push(rounded(ww, wd, 0.06));
  const well = new THREE.Mesh(cut(rim, slab + 0.04, 0.014, { curveSegments: 6 }).rotateX(-PI / 2), mats.panel);
  well.position.set(wc[0], F - slab, wc[1]);
  still.add(well);
  for (const [y, turn] of [[F + 0.036, -PI / 2], [F - slab + 0.004, PI / 2]]) {
    const seal = rounded(ww + 0.07, wd + 0.07, 0.09);
    seal.holes.push(rounded(ww + 0.004, wd + 0.004, 0.06));
    const made = new THREE.Mesh(cut(seal, 0.012, 0.007).rotateX(turn), mats.red);
    made.position.set(wc[0], y, wc[1]);
    still.add(made);
  }
  for (const p of rounded(ww + 0.14, wd + 0.14, 0.11).getSpacedPoints(24).slice(0, -1)) {
    const made = new THREE.Mesh(BOLT_UP, own.bolt);
    made.position.set(wc[0] + p.x, F + 0.045, wc[1] - p.y);
    still.add(made);
  }
  const gx = W.x[1] + 0.06;
  const gz = [W.z[0] - 0.04, W.z[1] - 0.06];
  const postTop = F + 0.98;
  rail(still, [[gx, F + 0.04, gz[0]], [gx, postTop, gz[0]], [gx, postTop, gz[1]], [-gx, postTop, gz[1]], [-gx, postTop, gz[0]], [-gx, F + 0.04, gz[0]]], 0.022, mats.hatch);
  for (const [x, z] of [[gx, gz[1]], [-gx, gz[1]], [gx, (gz[0] + gz[1]) / 2], [-gx, (gz[0] + gz[1]) / 2]]) rail(still, [[x, F + 0.04, z], [x, postTop, z]], 0.018, mats.hatch);
  rail(still, [[gx, F + 0.52, gz[0]], [gx, F + 0.52, gz[1]], [-gx, F + 0.52, gz[1]], [-gx, F + 0.52, gz[0]]], 0.016, mats.hatch);
  for (const s of [-1, 1]) {
    rail(still, [[s * 0.33, F - slab, W.z[1] + 0.04], [s * 0.33, F + 0.75, W.z[1] + 0.04], [s * 0.33, F + 0.86, gz[1] + 0.01]], 0.02, mats.hatch);
    rail(still, [[s * gx, F + 0.72, gz[0] - 0.25], [s * (gx - 0.07), F + 0.72, gz[0] - 0.25], [s * (gx - 0.07), F + 0.72, gz[0] - 0.55], [s * gx, F + 0.72, gz[0] - 0.55]], 0.014, mats.handle);
  }
  rail(still, [[-0.33, F - 0.05, W.z[1] + 0.04], [0.33, F - 0.05, W.z[1] + 0.04]], 0.016, mats.rack);
  paper.panel(still, 0.3, 0.075, label('TO BAY', { ground: '#3A6FC4', ink: '#F2F2EC' }), at(0, postTop - 0.12, gz[1] + 0.025), 800);
  paper.panel(still, 0.24, 0.05, label('HATCH  DECK', { ground: '#F2F2EC' }), at(0, postTop - 0.3, gz[1] + 0.025), 800);
  for (const s of [-1, 1]) paper.panel(still, 0.22, 0.05, label('MIND THE WELL', { ground: '#F2C230' }), at(s * (gx + 0.025), postTop - 0.2, (gz[0] + gz[1]) / 2, [s, 0, 0]), 800);

  ///////////////
  // Fittings: the camera, the screen on its arm, stowage aft
  ///////////////

  // The camera with a long lens on an articulated arm, aimed out of the forward-port side window.
  const aim = new THREE.Vector3(...sides[0].inward).negate();
  const camera = basis([0.4, 6.45, -4.35], aim.toArray());
  stand(box(loose(), 0.15, 0.11, 0.1, own.body, 0, 0, 0), camera);
  stand(box(loose(), 0.05, 0.04, 0.05, own.body, 0.03, 0.07, -0.01), camera);
  stand(box(loose(), 0.04, 0.09, 0.03, own.lens, -0.085, -0.005, 0.01), camera);
  stand(box(loose(), 0.012, 0.012, 0.004, mats.red, 0.055, 0.035, 0.051), camera);
  for (const [r0, r1, long, z, material] of [[0.042, 0.046, 0.28, 0.19, own.lens], [0.056, 0.05, 0.06, 0.36, mats.frame], [0.04, 0.04, 0.004, 0.392, own.blue], [0.048, 0.048, 0.02, 0.12, own.metal], [0.048, 0.048, 0.02, 0.25, own.metal]]) {
    const piece = cyl(loose(), r0, r1, long, material, 0, 0, z, 24);
    piece.rotation.x = PI / 2;
    stand(piece, camera);
  }
  const root = [corner(1, R0)[0] - 0.12, ROOF + 0.12, corner(1, R0)[1]];
  const elbow = [0.95, 6.32, -4.62];
  const mount = new THREE.Vector3(0, -0.07, -0.02).applyMatrix4(camera).toArray();
  bar(still, root, elbow, 0.028, mats.rack);
  bar(still, elbow, mount, 0.028, mats.rack);
  for (const j of [root, elbow, mount]) ball(still, 0.026, mats.panelDark, ...j, 14, 10, false);

  // The screen on its arm over the starboard console, from the drum's starboard corner.
  const screenAt = [-1.2, 5.93, -4.0];
  const screenTurn = at(...screenAt, [-screenAt[0], EYE[1] + 0.35 - screenAt[1], EYE[2] - 0.3 - screenAt[2]]);
  stand(plate(loose(), 0.38, 0.25, 0.02, 0.025, mats.frame, 0, 0, -0.03), screenTurn);
  const arm = display(zone, 0.34, 0.21, [320, 198], screenTurn, 'trident-arm-screen');
  const hinge = new THREE.Vector3(0, 0, -0.05).applyMatrix4(screenTurn).toArray();
  const knee = [-1.38, 6.12, -4.28];
  const base = [corner(4, R0)[0] + 0.12, ROOF + 0.1, corner(4, R0)[1]];
  bar(still, base, knee, 0.03, mats.rack);
  bar(still, knee, hinge, 0.03, mats.rack);
  for (const j of [base, knee, hinge]) ball(still, 0.028, mats.panelDark, ...j, 14, 10, false);

  // Aft: lockers on the back wall, a panel on each side wall, an extinguisher in its bracket to port.
  const aft = at(0, F + 0.95, AFT);
  stand(plate(loose(), 2.4, 0.95, 0.02, 0.006, mats.rack), aft);
  ['SPARES', 'SAMPLES', 'MEDICAL', 'SURVEY KIT'].forEach((name, i) => {
    const spot = within(aft, (i - 1.5) * 0.588, 0, 0.004);
    locker(0.555, 0.88, spot, 0.018, -0.02);
    paper.panel(still, 0.4, 0.075, label(name, { ground: '#2A2E33', ink: '#F2F2EC', rule: false }), within(spot, 0, 0.32, 0.018), 500);
  });
  for (const s of [-1, 1]) {
    switchPanel(1.1, 0.5, panelOf(s > 0 ? 41 : 43, s > 0 ? 'CABIN AIR  PORT' : 'DATA  RECORDERS', s > 0 ? ['FAN', 'HEAT', 'O2', 'CO2'] : ['REC 1', 'REC 2', 'LINK', 'GPS']), at(s * (IN - 0.008), F + 0.95, -5.75, [-s, 0, 0]), 400);
  }
  // Over each console and on aft: a breaker panel at the hand, stowage lockers strapped above the
  // handrail's line, the cable trunking under the ceiling with its drops, ribs between the bays and
  // placards; frames 24, 25 and 28 have no bare wall anywhere.
  for (const s of [-1, 1]) {
    const wx = s * (IN - 0.008);
    switchPanel(0.78, 0.36, panelOf(s > 0 ? 51 : 53, s > 0 ? 'BREAKERS  AUX  PORT' : 'BREAKERS  AUX  STBD', s > 0 ? ['BUS A', 'BUS B', 'JETS', 'LAMPS'] : ['SENS A', 'SENS B', 'DISH', 'PRINT']), at(s * (IN - 0.014), K.top + 0.3, -4.22, [-s, 0, 0]), 380);
    box(still, 0.02, 0.4, 0.82, mats.frame, s * (IN - 0.004), K.top + 0.3, -4.22);
    LOCKERS.forEach(([z, w], i) => {
      box(still, 0.12, 0.36, w - 0.006, mats.panel, s * (IN - 0.06), F + 1.6, z, 0.018);
      const spot = at(s * (IN - 0.118), F + 1.6, z, [-s, 0, 0]);
      locker(w - 0.03, 0.33, spot, 0.006, -0.055);
      paper.panel(still, w * 0.72, 0.062, label(LOCKER_NAMES[(s > 0 ? 0 : 3) + i], { ground: '#2A2E33', ink: '#F2F2EC', rule: false }), within(spot, 0, 0.05, 0.006), 500, 0.003);
      for (const dy of [-0.11, 0.11]) box(still, 0.006, 0.03, w - 0.004, mats.hatch, s * (IN - 0.1245), F + 1.6 + dy * 1.15, z);
    });
    box(still, 0.07, 0.07, -3.1 - AFT, mats.panelDark, s * (IN - 0.035), ROOF - 0.07, (AFT - 3.1) / 2);
    for (const z of [-4.425, -6.3]) box(still, 0.04, ROOF - 0.07 - K.top, 0.04, mats.panelDark, s * (IN - 0.02), (ROOF - 0.07 + K.top) / 2, z);
    for (const z of [-4.68, -5.16, -6.38]) box(still, 0.035, RISE - 0.1, 0.05, mats.rack, s * (IN - 0.018), F + RISE / 2, z);
    paper.panel(still, 0.24, 0.05, label(s > 0 ? 'FIRE BOTTLE AFT' : 'NO STOWAGE ON CONSOLE', { ground: '#FFB627', ink: '#14171C' }), at(wx, K.top + 0.06, -4.22, [-s, 0, 0]), 700);
    paper.panel(still, 0.2, 0.05, label('HANDHOLD', { ground: '#E9E9E2' }), at(wx, F + 1.42, -5.3, [-s, 0, 0]), 700);
  }
  for (const x of [-1.3, 1.3]) box(still, 0.07, RISE - 0.12, 0.05, mats.panelDark, x, F + RISE / 2, AFT + 0.025);
  box(still, 2.5, 0.07, 0.06, mats.panelDark, 0, ROOF - 0.07, AFT + 0.03);
  switchPanel(0.5, 0.3, panelOf(57, 'CABIN  VENT  AFT', ['FLOW', 'HEAT']), at(-0.75, F + 1.72, AFT + 0.004), 380);
  switchPanel(0.5, 0.3, panelOf(59, 'SURVEY  REC  AFT', ['TAPE 1', 'TAPE 2']), at(0.75, F + 1.72, AFT + 0.004), 380);
  cyl(still, 0.06, 0.06, 0.42, mats.red, IN - 0.1, F + 0.35, -6.5, 28, 0.04);
  cyl(still, 0.03, 0.04, 0.06, mats.frame, IN - 0.1, F + 0.585, -6.5, 20);
  for (const y of [F + 0.22, F + 0.48]) box(still, 0.04, 0.02, 0.16, mats.rack, IN - 0.03, y, -6.5);

  ///////////////
  // The lights, the controls' places
  ///////////////

  const hemi = new THREE.HemisphereLight('#B6C8E2', '#3A4252', 0.85);
  hemi.position.set(0, ROOF, DZ);
  zone.add(hemi);
  lamp(zone, LIGHTS[0], LAMPS.dim, { power: 5.2, distance: 6 });
  lamp(zone, LIGHTS[1], LAMPS.dim, { power: 7, distance: 5, lens: false });
  hitBox(zone, 'trident-ladder-down', 0.9, 0.6, 0.9, wc[0], F + 0.3, wc[1]);

  paper.done();
  gather(zone, still);
  const own2 = { levers, key, keypad, sweep, attitude, blink: [own.blinkA, own.blinkG], chart, scanner, arm, water, last: { chart: -1, scan: -1, arm: -1 }, row: 0, jumpAt: null, pull: 0 };
  idle(0, own2, {});
  return own2;
}

///////////////
// The controls
///////////////

export const controls = [
  { id: 'trident-helm', part: 'trident-helm', kind: 'seat', act: 'sit', label: 'Helm: sit', seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  { id: 'trident-takeoff', part: 'trident-throttle', kind: 'lever', act: 'depart', label: 'Throttles: take off' },
  {
    id: 'trident-home',
    part: 'trident-home-key',
    kind: 'button',
    act: 'home',
    label: 'Navigation: home',
    move: (p, own) => {
      if (own?.key) own.key.rotation.y = -1.2 * Math.sin(p * PI);
    },
  },
  { id: 'trident-sessions', part: 'trident-chart', kind: 'screen', act: 'sessions', label: 'Chart table: sessions' },
  {
    id: 'trident-reply',
    part: 'trident-keypad',
    kind: 'button',
    act: 'reply',
    label: 'Keypad: reply',
    move: (p, own) => {
      if (own?.keypad) own.keypad.position.y = TOP - 0.004 * Math.sin(p * PI);
    },
  },
  { id: 'trident-scanner', part: 'trident-scanner', kind: 'screen', act: 'scanner', label: 'Scanner: look outside' },
  { id: 'trident-ladder-down', part: 'trident-ladder-down', kind: 'ladder', act: 'go', label: 'Ladder: down to the bay', to: CLIMBS.down },
];

///////////////
// Running
///////////////

// The sweep turns; the chart table, the waterfall and the arm's screen are drawn afresh a few times
// a second with the values of the moment; the throttles follow the thrust; the attitude ball
// pitches into the climb; two chips blink.
export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const phase = drive.phase ?? 'docked';
  const flying = phase !== 'docked';
  const r = readings(drive, t);
  own.sweep.rotation.z = -t * 1.7;
  const { jets, mains } = thrust(drive);
  own.pull += (Math.max(mains, jets * 0.7) - own.pull) * 0.15;
  own.levers.forEach((lever, i) => {
    lever.rotation.x = -0.55 + 0.95 * own.pull * (i === 1 ? 0.85 : 1);
  });
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const pitch = phase === 'jump' ? climb((t - own.jumpAt) / SECONDS.out).pitch : phase === 'lift' ? 0.06 * (drive.flight ?? 0) : 0;
  own.attitude.rotation.x = -pitch * 1.5;
  own.attitude.rotation.z = flying ? 0.05 * Math.sin(t * 0.6) : 0;
  own.blink[0].color.set(Math.floor(t * 2) % 2 ? LAMPS.amber : '#3A2A10');
  own.blink[1].color.set(Math.floor(t * 0.8) % 3 ? LAMPS.green : '#10301E');
  // The displays, each on its own beat so no two are drawn in one frame.
  const beat = (name, rate, offset) => {
    const k = Math.floor(t * rate + offset);
    if (k === own.last[name]) return false;
    own.last[name] = k;
    return true;
  };
  if (beat('chart', 5, 0)) {
    drawChart(own.chart.pen, own.chart.w, own.chart.h, r);
    own.chart.texture.needsUpdate = true;
  }
  if (beat('scan', 8, 0.33)) {
    own.row += 1;
    scrollWater(own.water.pen, own.water.canvas, own.row, drive.flight ?? 0);
    drawScanner(own.scanner.pen, own.scanner.w, own.scanner.h, own.water.canvas, r);
    own.scanner.texture.needsUpdate = true;
  }
  if (beat('arm', 4, 0.66)) {
    drawProfile(own.arm.pen, own.arm.w, own.arm.h, t, r, flying);
    own.arm.texture.needsUpdate = true;
  }
}

export function cockpit() {
  return {};
}
