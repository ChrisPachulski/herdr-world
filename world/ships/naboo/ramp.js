// The way in, as The Phantom Menace shows it (frames 15, 16, 17): the flush chrome panel in the
// belly's shallow housing swings down on its aft edge until its rolled forward lip rests on the
// deck, two hydraulic rams lowering it and the grilled plates of its housing folding out either
// side; its dark tread has two pale stripes running up it that end in a chevron near its head and a
// row of round white lamps down each pale side band. The owner walks aft up it, under the chin,
// through the doorway where their eye meets the belly, up the open well in the hold's floor, and in
// under the round-headed arch that stands over it.
//
// This file builds the room's part of that: the ramp's tread carried on up into the hold, painted
// as the hull's ramp is, its lamps lit; the well round it in the hold's floor, its sides
// dark, a low kerb and rail round it forward of the arch; the round-headed arch over it (the ship's door language,
// no tympanum and no gold); and the plain white and grey ramp control on its post at the port side
// of the ramp's head, which raises and lowers the ramp, its lamp amber while the ramp moves, green
// once it is down and red in orbit, where it cannot be used. It also lowers and raises the ramp on
// the hull (doors), and lines the opening in the belly, hangs the rams there and folds out the
// housing's grilled plates (cockpit).
//
// Everything in the room is in the room's coordinates (plan.js): the main deck at y = 0.
import { THREE, std, basic, canvasTex, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { HOLE, HINGE_Y, DOWN, RAMP, RAMP_HALF, RAMP_LAMPS, FLUSH, HOUSING_HALF, rampPaint, rampTurn, over, under } from './hull.js';
import { THRESHOLD, RAMP_ROOM, RAMP_WAY, GROW, rampY, toRoom } from './plan.js';
import { bin, block, cube, quad, rod, mesh, hitBox, blink, roundel, fabric, TONE, GLOWS } from './kit.js';

const HEAD = RAMP_WAY.head;                         // z where the tread meets the main deck
const OUTER = RAMP_ROOM.outer;                      // how far past the doorway the tread is kept
const HALF = RAMP_WAY.half;                         // half the walkable tread's width
const WELL = RAMP_WAY.slot.half[0];                 // the well's and the tunnel's walls, either side of the middle
const AFT = RAMP_WAY.slot.at[1] - RAMP_WAY.slot.half[1];   // the well's aft end, a little forward of the ramp's head
const FORE = RAMP_WAY.arch.z;                       // the hold's forward wall, over the tunnel's mouth
const ARCH = RAMP_WAY.arch;                         // the round-headed arch in it
const TOP = ARCH.spring + ARCH.half;                // the arch's crown
const ARCH_FORE = FORE + 0.23;                      // the arch's fore face
const GUARD = RAMP_WAY.guard;                       // the kerb and the rail round the well forward of the arch
const CONTROL = RAMP_WAY.control;

// Round the ramp control's post on the hold's deck, where the feet may not go.
const POST = { at: [CONTROL[0], CONTROL[2]], half: [0.12, 0.12] };

const up = [0, Math.cos(DOWN), Math.sin(DOWN)];      // square to the tread

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'ramp',
    name: 'The ramp',
    zone: 'hold',
    budget: 17500,
    lights: 1,
    spawn: { at: [0, rampY(5.4), 5.4], facing: 0 },
    shapes: [
      // The tread from just aft of its head, where it meets the hold's deck, down to the doorway;
      // past the doorway the top of the hull's ramp, walked only while the ramp is down.
      { kind: 'rect', at: [0, (HEAD - 0.2 + RAMP_ROOM.door) / 2], half: [HALF, (RAMP_ROOM.door - HEAD + 0.2) / 2], floor: (x, z) => rampY(z) },
      { kind: 'rect', at: [0, (RAMP_ROOM.door + OUTER) / 2], half: [HALF, (OUTER - RAMP_ROOM.door) / 2], floor: (x, z) => rampY(z), door: true },
      // The deck under the ramp control's post, where the feet may not go: laid over the hold's
      // deck, so the block below keeps them off it.
      { kind: 'rect', ...POST, y: 0 },
    ],
    blocks: [
      { kind: 'rect', ...POST },
      // The jambs of the way aft to the cockpit, which stand on the tread's head either side.
      ...[-1, 1].map((s) => ({ kind: 'rect', at: [s * 0.96, 1.52], half: [0.31, 0.43] })),
    ],
    anchors: {
      door: { at: THRESHOLD.room, facing: 0 },
      head: { at: [0, 0, HEAD - 0.3], facing: 0 },
    },
  },
];
export const DOORWAYS = [];

///////////////
// Painters
///////////////

// The ramp control's face: plain grey, a dark up arrow over a dark down arrow, the word over them.
function controlFace(pen, w, h) {
  pen.fillStyle = '#9EA2A7';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6C7076';
  pen.lineWidth = 3;
  pen.strokeRect(5, 5, w - 10, h - 10);
  text(pen, 'RAMP', w / 2, h * 0.2, { font: `700 ${Math.round(h * 0.1)}px "Avenir Next Condensed", "Arial Narrow", sans-serif`, color: '#2B2E33', align: 'center', base: 'middle' });
  pen.fillStyle = '#2B2E33';
  for (const [y, s] of [[h * 0.5, -1], [h * 0.74, 1]]) {
    pen.beginPath();
    pen.moveTo(w / 2 - w * 0.17, y - s * h * 0.06);
    pen.lineTo(w / 2 + w * 0.17, y - s * h * 0.06);
    pen.lineTo(w / 2, y + s * h * 0.06);
    pen.fill();
  }
}

// The grille of the housing's folding side plates: a pale grey frame round rows of dark slots.
function grille(pen, w, h) {
  pen.fillStyle = '#8F9399';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2E3136';
  const rim = w * 0.1;
  for (let y = rim; y < h - rim; y += 9) pen.fillRect(rim, y, w - 2 * rim, 5);
  pen.strokeStyle = '#B5B8BC';
  pen.lineWidth = 4;
  pen.strokeRect(3, 3, w - 6, h - 6);
}

// The well's sides, a metre and a half of them across the canvas: dark machinery panels in pale
// grey frames, a ribbed band along their foot and a row of small round lamps over it, as the bay
// over the ramp shows its lamps in rows (frame 15). The frames, the panels in them and the lamps are
// moulded over the picture (panels, bead), each coloured by a spot of it (SPOT); the lamps' own spot
// lies behind a moulded panel, where it is never seen.
const BAY = 1.5;                                    // metres one picture covers, each way
const PANELS = [[0.04, 0.46], [0.54, 0.96]];        // the two panels across it, and their top and foot down it
const PANEL = [0.18, 0.78];
const BEADS = { across: [0.25, 0.75], down: 0.81, r: 0.027 };   // the lamps' places in it, and how big each is in metres
const SPOT = { frame: [0.04, 0.5], panel: [0.25, 0.5], bead: [0.25, 0.7] };

function lit(pen, w, h) {
  pen.fillStyle = '#F2F4F6';
  pen.fillRect((SPOT.bead[0] - 0.03) * w, (0.97 - SPOT.bead[1]) * h, 0.06 * w, 0.06 * h);
}

function tunnelPaint(pen, w, h) {
  pen.fillStyle = '#4D4B54';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#797680';
  pen.lineWidth = w / 64;
  for (const [x0, x1] of PANELS) pen.strokeRect(x0 * w, PANEL[0] * h, (x1 - x0) * w, (PANEL[1] - PANEL[0]) * h);
  pen.fillStyle = '#3C4147';
  pen.fillRect(0, 0.84 * h, w, 0.16 * h);
  pen.fillStyle = '#23262A';
  for (let x = 0; x < w; x += w / 12) pen.fillRect(x, 0.86 * h, w / 30, 0.12 * h);
  lit(pen, w, h);
  pen.fillStyle = '#4A5057';
  pen.fillRect(0, 0, w, 0.05 * h);
}

// The lamps' spot alone, on black: all of the well's sides that shines by itself.
function beadGlow(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  lit(pen, w, h);
}

///////////////
// Materials
///////////////

// The Queen's ship is polished daily: brushed metal and the tread's non-slip coat, photographed
// (storyboard/wear), with next to no grime. What the paint used to give off by itself comes from the
// ship's own fill, so the bay still reads dark but shaped. Each mirrors a little of the room, which
// also keeps it out of the plain finishes the room's heaps are joined into (../naboo.js).
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0.03, chips: 0, relief: 0, spread: 0.04, mirror: 0.25 };
const BRUSHED = { ...WORN, set: 'metal', setScale: 0.4, setStrength: [0.6, 1.4, 0.8] };
const ENAMEL = { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [0.35, 1.2, 0.8] };

function tunnelMaterials() {
  const [picture, glow] = [tunnelPaint, beadGlow].map((paint) => {
    const made = canvasTex(512, 512, paint);
    made.wrapS = THREE.RepeatWrapping;
    made.wrapT = THREE.RepeatWrapping;
    return made;
  });
  // One for the well's sides, which are left out of the picture from the hangar, and one for the rest.
  return [0, 1].map(() => {
    const made = std('#FFFFFF', { rough: 0.6, metal: 0.35, flat: false });
    made.map = picture;
    made.emissive.set('#FFFFFF');
    made.emissiveMap = glow;
    made.emissiveIntensity = 0.7;
    return wear(made, { ...BRUSHED, setStrength: [0.4, 1.2, 0.8], fill: 3.4, mirror: 0.4 });
  });
}

// The hull ramp's own face (hull.js), drawn twice as fine for feet that stand on it.
function treadMaterial() {
  const made = std('#FFFFFF', { rough: 0.6, metal: 0.2, flat: false });
  made.map = canvasTex(512, 1536, (pen, w, h) => {
    pen.scale(2, 2);
    rampPaint(pen, w / 2, h / 2);
  });
  return wear(made, { ...WORN, set: 'grit', setScale: 0.45, setStrength: [0.3, 1, 0.8], fill: 2.6, mirror: 0.15 });
}

///////////////
// Build
///////////////

// A made geometry into a heap, its own [x, y, z] along `axes` from `at`; every corner takes the one
// spot `uv` of the heap's picture. `shown` says, of the way a face looks (three times over, along those
// axes), whether it is drawn: a part that lies against a wall leaves its back out.
function pour(into, geometry, at, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], uv = [0, 0], shown = null) {
  const { position, normal } = (geometry.index ? geometry.toNonIndexed() : geometry).attributes;
  const turn = (a) => [0, 1, 2].map((d) => a[0] * axes[0][d] + a[1] * axes[1][d] + a[2] * axes[2][d]);
  const [a, b, c] = axes;
  const mirrored = (a[1] * b[2] - a[2] * b[1]) * c[0] + (a[2] * b[0] - a[0] * b[2]) * c[1] + (a[0] * b[1] - a[1] * b[0]) * c[2] < 0;
  for (let i = 0; i < position.count; i += 3) {
    if (shown && !shown(...['getX', 'getY', 'getZ'].map((get) => normal[get](i) + normal[get](i + 1) + normal[get](i + 2)))) continue;
    for (const k of mirrored ? [i, i + 2, i + 1] : [i, i + 1, i + 2]) {
      into.position.push(...turn([position.getX(k), position.getY(k), position.getZ(k)]).map((v, d) => v + at[d]));
      into.normal.push(...turn([normal.getX(k), normal.getY(k), normal.getZ(k)]));
      into.uv.push(...uv);
    }
  }
}

const offWall = (x, y, z) => z > -0.01;

// A flat outline drawn out to `depth`, its edges rolled to `r` inside those sizes.
const rolled = (shape, depth, r, steps, curveSegments = 4) => smoothed(new THREE.ExtrudeGeometry(shape, {
  depth: depth - 2 * r, curveSegments, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: steps,
}).translate(0, 0, r));

// A rectangle about the middle with round corners, as an outline or as the hole in one.
function rounded(path, w, h, r) {
  const [x, y] = [w / 2, h / 2];
  path.moveTo(r - x, -y);
  path.lineTo(x - r, -y);
  path.absarc(x - r, r - y, r, -Math.PI / 2, 0);
  path.lineTo(x, y - r);
  path.absarc(x - r, y - r, r, 0, Math.PI / 2);
  path.lineTo(r - x, y);
  path.absarc(r - x, y - r, r, Math.PI / 2, Math.PI);
  path.lineTo(-x, r - y);
  path.absarc(r - x, r - y, r, Math.PI, Math.PI * 1.5);
  return path;
}

// The tread: the hull ramp's own face carried on up into the hold, one sloped run from the head
// down past the doorway, as wide as the tunnel, its round lamps lit along both side bands; a grey
// nosing across its head where it meets the deck.
function treadway(into) {
  const run = (z) => (z - HEAD) / Math.cos(DOWN) / GROW;   // hull metres down the ramp from its head
  const u = (x) => (x / GROW + RAMP_HALF) / (2 * RAMP_HALF);
  const v = (z) => 1 - run(z) / RAMP;
  const corners = [[-WELL, rampY(HEAD), HEAD], [WELL, rampY(HEAD), HEAD], [WELL, rampY(OUTER), OUTER], [-WELL, rampY(OUTER), OUTER]];
  quad(into.tread, corners, up, corners.map(([x, , z]) => [u(x), v(z)]));
  for (const s of [-1, 1]) {
    for (const d of RAMP_LAMPS.along) {
      const z = HEAD + d * GROW * Math.cos(DOWN);
      if (z > OUTER - 0.1) continue;
      const at = [s * RAMP_LAMPS.across * GROW, rampY(z) + 0.008, z];
      const r = RAMP_LAMPS.r * GROW;
      roundel(into.lamp, at, up, r, 32);
      // The metal ring each lamp is set in, rolled down to the tread.
      const ring = new THREE.LatheGeometry([[r + 0.014, -0.008], [r + 0.011, 0], [r + 0.004, 0.003], [r - 0.002, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
      pour(into.rib, ring, at, [[1, 0, 0], up, [0, -up[2], up[1]]]);
    }
  }
  cube(into.trim, 2 * WELL, 0.03, 0.08, 0, 0.0, HEAD + 0.04, ['-v']);
}

// The well cut into the deck has nosing along its edges and a riser at the ramp head.
function well(into) {
  for (const s of [-1, 1]) {
    const x = s * WELL;
    cube(into.trim, 0.06, 0.04, GUARD.end - AFT, x - s * 0.03, -0.02, (AFT + GUARD.end) / 2);
  }
  quad(into.wall, [[-WELL, 0, AFT], [WELL, 0, AFT], [WELL, rampY(AFT) - 0.08, AFT], [-WELL, rampY(AFT) - 0.08, AFT]], [0, 0, 1]);
}

// The belly's skin over the tread's edge: the lining over the plank stops there, and below it the
// plank has open air on both sides, seen from outside.
const liningBottom = (x, z) => toRoom([x / GROW, under(x / GROW, z / GROW), z / GROW])[1] + 0.015;

// One of the round lamps on the well's sides or the kerb, standing a little off the face.
function bead(into, x, y, z, s) {
  const from = into.uv.length;
  roundel(into, [x - s * 0.004, y, z], [-s, 0, 0], BEADS.r, 20);
  for (let i = from; i < into.uv.length; i += 2) [into.uv[i], into.uv[i + 1]] = SPOT.bead;
}

// The panels of the well's sides, wherever they show over the tread: each a rolled frame standing
// off the wall and in it a panel eased at its edges; and the lamps under them.
function panels(into, s, x, door) {
  const axes = [[0, 0, 1], [0, 1, 0], [-s, 0, 0]];
  for (let bay = 0; AFT + bay * BAY < door; bay += 1) {
    for (let row = 0; row < 2; row += 1) {
      const [top, foot] = PANEL.map((v) => -(row + v) * BAY);
      for (const [u0, u1] of PANELS) {
        const z0 = AFT + (bay + u0) * BAY;
        const z1 = Math.min(AFT + (bay + u1) * BAY, door - 0.03);
        if (z1 - z0 < 0.15 || top < rampY(z1)) continue;
        const [w, h] = [z1 - z0, top - foot];
        const at = [x, (top + foot) / 2, (z0 + z1) / 2];
        const frame = rounded(new THREE.Shape(), w + 0.03, h + 0.03, 0.035);
        frame.holes.push(rounded(new THREE.Path(), w - 0.03, h - 0.03, 0.02));
        pour(into, rolled(frame, 0.018, 0.007, 2, 2), at, axes, SPOT.frame, offWall);
        pour(into, roundedBox(w - 0.07, h - 0.07, 0.022, 0.009, 1), at, axes, SPOT.panel, offWall);
      }
      for (const u of BEADS.across) {
        const [y, z] = [-(row + BEADS.down) * BAY, AFT + (bay + u) * BAY];
        if (z < door - 0.05 && y > rampY(z) + 0.03) bead(into, x, y, z, s);
      }
    }
  }
}

// The well's sides from the deck down to the tread, and across its fore end the strip over the
// doorway's top: all that is seen of the inside from the hold, and all the eye on the ramp sees up
// to the deck, so it never looks out behind the deck's own edge. They are not drawn in the
// doorway's picture from the hangar: from outside the plank's sides stay open (openOutside).
function sides(into) {
  const door = RAMP_ROOM.door + 0.03;
  const long = (z) => (z - AFT) / BAY;
  for (const s of [-1, 1]) {
    const x = s * (WELL + 0.01);
    quad(into.side, [[x, rampY(AFT) - 0.1, AFT], [x, rampY(door) - 0.1, door], [x, 0, door], [x, 0, AFT]], [-s, 0, 0], [[0, 1 + (rampY(AFT) - 0.1) / 1.5], [long(door), 1 + (rampY(door) - 0.1) / 1.5], [long(door), 1], [0, 1]]);
    panels(into.side, s, x, door);
  }
  quad(into.trim, [[-WELL - 0.01, -0.03, door], [WELL + 0.01, -0.03, door], [WELL + 0.01, 0, door], [-WELL - 0.01, 0, door]], [0, 0, -1]);
}

// A mesh left out of the picture the hangar has of the room through the doorway.
function openOutside(made) {
  const { material } = made;
  made.onBeforeRender = (renderer) => {
    const inside = renderer.getRenderTarget()?.texture.name !== 'outside-portal';
    material.colorWrite = inside;
    material.depthWrite = inside;
  };
}

// Round the open well forward of the arch, where the feet go round it: a low kerb on the deck and an
// open dark rail over it, no higher than the worktable, so the ramp and the arch are seen from every side.
function rail(into) {
  const { half, end, high, kerb } = GUARD;
  const from = ARCH_FORE;
  const ease = 0.012;                               // how far the kerb's edges are rolled
  const tall = 0.165;                               // how much of the picture the kerb's inner face shows: its ribbed band, up to the lamps
  const inner = (x, z0, z1, s) => {
    const lip = kerb - ease;
    quad(into.trim, [[x, 0, z0], [x, 0, z1], [x, liningBottom(x, z1), z1], [x, liningBottom(x, z0), z0]], [-s, 0, 0]);
    quad(into.dark, [[x, liningBottom(x, z0), z0], [x, liningBottom(x, z1), z1], [x, lip, z1], [x, lip, z0]], [-s, 0, 0], [[z0 / BAY, 0], [z1 / BAY, 0], [z1 / BAY, tall], [z0 / BAY, tall]]);
    for (let k = Math.floor(z0 / BAY); k * BAY < z1; k += 1) {
      for (const u of BEADS.across) {
        const z = (k + u) * BAY;
        if (z > z0 + 0.04 && z < z1 - 0.04) bead(into.dark, x, lip - 0.035, z, s);
      }
    }
  };
  const x = (WELL + half) / 2;
  const z = end + 0.02;
  for (const s of [-1, 1]) {
    inner(s * WELL, from, end, s);
    // Its flat face over the well is the lit one above.
    pour(into.rib, roundedBox(half - WELL, kerb, z - from, ease, 2), [s * x, kerb / 2, (z + from) / 2], undefined, undefined, (nx) => -s * nx < 2.99);
  }
  pour(into.rib, roundedBox(2 * half, kerb, 0.04, ease, 2), [0, kerb / 2, z]);
  // Two round bars, a ball where each turns its corner, on round posts.
  for (const [y, r] of [[high - 0.02, 0.02], [(high + kerb) / 2, 0.01]]) {
    for (const s of [-1, 1]) {
      rod(into.rib, [s * x, y, from], [s * x, y, z], r, 16);
      pour(into.rib, new THREE.SphereGeometry(r, 16, 6), [s * x, y, z]);
    }
    rod(into.rib, [-x, y, z], [x, y, z], r, 16);
  }
  const post = (px, pz) => {
    rod(into.rib, [px, kerb - 0.005, pz], [px, high - 0.03, pz], 0.0175, 16);
    pour(into.rib, new THREE.LatheGeometry([[0.0174, 0.014], [0.021, 0.004], [0.027, 0]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 16), [px, kerb, pz]);
  };
  const posts = 3;
  for (const s of [-1, 1]) for (let k = 0; k <= posts; k += 1) post(s * x, from + 0.05 + ((z - from - 0.05) * k) / posts);
  for (const at of [-1, 1]) post((at * x) / 3, z);
}

// The exterior portal must stop at the opening's sides and tread. These faces write depth in
// that projection only, leaving the real hangar visible around the plank.
function maskPortal(zone) {
  const into = bin();
  const z0 = HEAD;
  const z1 = RAMP_ROOM.door;
  const low = (z) => rampY(z) - 0.04;
  for (const s of [-1, 1]) {
    const x = s * WELL;
    quad(into, [[x, low(z0), z0], [x, low(z1), z1], [x, liningBottom(x, z1), z1], [x, liningBottom(x, z0), z0]], [s, 0, 0]);
  }
  quad(into, [[-WELL, low(z0), z0], [WELL, low(z0), z0], [WELL, low(z1), z1], [-WELL, low(z1), z1]], [0, -1, 0]);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const mask = mesh(zone, into, depth, 'naboo-ramp-portal-mask');
  mask.renderOrder = -2;
  mask.onBeforeRender = (renderer) => {
    depth.depthWrite = renderer.getRenderTarget()?.texture.name === 'outside-portal';
  };
}

// The bulkhead over the well, round the round-headed arch the ramp comes up
// through: grey-white bulkhead, the arch's reveal, and a plain white moulding standing proud round
// its head and down its jambs. The hold runs on round it, so it is a gate standing over the well,
// finished on every side: the same face and moulding forward, and capped over the top, down the
// sides and under its jambs.
function forward(into) {
  const crown = TOP + 0.11;
  const turn = 0.02;
  const gate = new THREE.Shape();
  gate.moveTo(-ARCH.half, 0);
  gate.lineTo(-WELL, 0);
  gate.lineTo(-WELL, crown - turn);
  gate.absarc(turn - WELL, crown - turn, turn, Math.PI, Math.PI / 2, true);
  gate.lineTo(WELL - turn, crown);
  gate.absarc(WELL - turn, crown - turn, turn, Math.PI / 2, 0, true);
  gate.lineTo(WELL, 0);
  gate.lineTo(ARCH.half, 0);
  for (let k = 0; k <= ROUND; k += 1) {
    const a = (Math.PI * k) / ROUND;
    gate.lineTo(Math.cos(a) * ARCH.half, ARCH.spring + Math.sin(a) * ARCH.half);
  }
  pour(into.bulkhead, rolled(gate, ARCH_FORE - FORE, EDGE, 2), [0, 0, FORE]);
  for (const [f, way] of [[FORE, -1], [ARCH_FORE, 1]]) moulding(into, f, way);
}

const ROUND = 56;                                   // the pieces the arch's half circle is drawn in
const EDGE = 0.015;                                 // how far the gate's own edges are rolled, the moulding tucked back over them

// The moulding round the arch: a band with rolled edges standing off the face, swept up one jamb,
// over the head and down the other.
function moulding(into, f, way) {
  const [band, proud, r] = [0.07, 0.025, 0.011];
  const roll = (at, from) => [0, 1, 2, 3].map((k) => {
    const a = from - (k * Math.PI) / 6;
    return { out: at + r * Math.cos(a), off: proud - r + r * Math.sin(a), n: [Math.cos(a), Math.sin(a)] };
  });
  const profile = [{ out: 0, off: -EDGE, n: [-1, 0] }, ...roll(r, Math.PI), ...roll(band - r, Math.PI / 2), { out: band, off: 0, n: [1, 0] }, { out: band, off: 0, n: [0, -1] }, { out: band / 2, off: 0, n: [0, -1] }];
  const path = [{ at: [ARCH.half, 0], d: [1, 0] }];
  for (let k = 0; k <= ROUND; k += 1) {
    const d = [Math.cos((Math.PI * k) / ROUND), Math.sin((Math.PI * k) / ROUND)];
    path.push({ at: [d[0] * ARCH.half, ARCH.spring + d[1] * ARCH.half], d });
  }
  path.push({ at: [-ARCH.half, 0], d: [-1, 0] });
  const point = ({ at, d }, { out, off }) => [at[0] + d[0] * out, at[1] + d[1] * out, f + way * off];
  const normal = ({ d }, { n }) => [d[0] * n[0], d[1] * n[0], way * n[1]];
  for (let i = 1; i < path.length; i += 1) {
    for (let j = 1; j < profile.length; j += 1) {
      if (profile[j].out === profile[j - 1].out && profile[j].off === profile[j - 1].off) continue;
      const ends = [[path[i - 1], profile[j - 1]], [path[i], profile[j - 1]], [path[i], profile[j]], [path[i - 1], profile[j]]];
      const normals = ends.map((end) => normal(...end));
      quad(into.white, ends.map((end) => point(...end)), [0, 1, 2].map((d) => normals[0][d] + normals[2][d]), undefined, normals);
    }
  }
}

// The ramp control at the port side of the ramp's head: a slim white post on the hold's deck and on
// it a plain white box turned aft and in toward the ramp, its grey face carrying the lamp over the
// word and the arrows, the key under them.
function control(zone, film) {
  const [x, y, z] = CONTROL;
  const heap = { white: bin(), grey: bin() };
  rod(heap.white, [x, 0, z], [x, y - 0.16, z], 0.03, 32);
  pour(heap.grey, roundedBox(0.12, 0.02, 0.12, 0.008, 2), [x, 0.01, z]);
  mesh(zone, heap.white, film.white, 'naboo-ramp-post');
  mesh(zone, heap.grey, film.machinery, 'naboo-ramp-post-foot');
  const group = new THREE.Group();
  group.name = 'naboo-ramp-control';
  group.position.set(x, y, z);
  group.rotation.y = Math.PI + Math.PI / 6;
  zone.add(group);
  const body = bin();
  pour(body, roundedBox(0.22, 0.34, 0.07, 0.018, 3), [0, 0, 0]);
  mesh(group, body, film.white, 'naboo-ramp-panel');
  // The face is a printed plate, lit by the room like the box it is on, not a screen.
  const face = sign(group, 0.17, 0.26, controlFace, { y: -0.02, z: 0.0355, ppm: 800 });
  const print = std('#FFFFFF', { rough: 0.5, metal: 0.1, flat: false });
  print.map = face.material.map;
  face.material = wear(print, { ...ENAMEL, fill: 1.6 });
  const lamp = new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false });
  const pad = new THREE.Mesh(roundedBox(0.12, 0.03, 0.02, 0.007, 2), lamp);
  pad.position.set(0, 0.135, 0.035);
  group.add(pad);
  const key = new THREE.Mesh(roundedBox(0.1, 0.045, 0.02, 0.007, 2), wear(std('#5E6268', { rough: 0.5, metal: 0.3, flat: false }), ENAMEL));
  key.position.set(0, -0.145, 0.035);
  group.add(key);
  hitBox(group, 'naboo-ramp-reach', 0.3, 0.45, 0.2, 0, 0, 0.02);
  return { pad, key, lamp };
}

export function build({ zones }) {
  const zone = zones.hold;
  const film = fabric();
  const tread = treadMaterial();
  const kinds = { tread: bin(), lamp: bin(), trim: bin(), wall: bin(), side: bin(), dark: bin(), rib: bin(), bulkhead: bin(), white: bin() };
  treadway(kinds);
  well(kinds);
  sides(kinds);
  rail(kinds);
  forward(kinds);
  const own = control(zone, film);
  mesh(zone, kinds.tread, tread, 'naboo-ramp-tread');
  mesh(zone, kinds.lamp, film.lampWhite, 'naboo-ramp-lamps');
  mesh(zone, kinds.trim, film.machinery, 'naboo-ramp-trim');
  mesh(zone, kinds.wall, film.bulkheadPlain, 'naboo-ramp-well');
  const [lining, wall] = tunnelMaterials();
  openOutside(mesh(zone, kinds.side, wall, 'naboo-ramp-well-sides'));
  mesh(zone, kinds.dark, lining, 'naboo-ramp-tunnel');
  mesh(zone, kinds.rib, wear(std('#777478', { rough: 0.5, metal: 0.22, flat: false }), { ...BRUSHED, fill: 0.8, mirror: 0.5 }), 'naboo-ramp-ribs');
  mesh(zone, kinds.bulkhead, film.bulkhead, 'naboo-ramp-arch-wall');
  mesh(zone, kinds.white, film.white, 'naboo-ramp-arch');
  maskPortal(zone);
  // The lamp over the head of the ramp, that lights the way up from the hold.
  const light = new THREE.PointLight(GLOWS.white, 2.35, 5.4, 1.6);
  light.position.set(...RAMP_WAY.lamp);
  zone.add(light);
  return { ...own, light };
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'ramp-control',
    part: 'naboo-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Ramp control: raise or lower the ramp',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.key) own.key.position.z = 0.035 - 0.012 * Math.sin(Math.PI * p);
    },
  },
];

const AMBER = new THREE.Color('#FFB23A');
const GREEN = new THREE.Color('#5BFF8E');
const RED = new THREE.Color('#FF3A24');
const DARK = new THREE.Color('#3A2A10');

// The control's lamp: amber, blinking, while the ramp moves; green once it is down; amber and
// steady while it is up; red in orbit, where the ramp cannot be used; blinking red while a session
// waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own?.lamp) return;
  const ajar = drive.ajar ?? 0;
  let colour = AMBER;
  if (drive.outside === 'orbit') colour = RED;
  else if (ajar >= 0.99) colour = GREEN;
  else if (ajar > 0.01) colour = Math.floor(t * 4) % 2 ? AMBER : DARK;
  if (blink(t, drive.cloister)) colour = RED;
  own.lamp.color.copy(colour);
}

///////////////
// Outside: the ramp on the hull, the lining of its opening, its rams and the housing's plates
///////////////

// What cockpit() hung round the opening, kept by the hull's parts they move with.
const fittings = new WeakMap();

const RAM = { mount: HOLE[0] + 3.05, foot: 3.97, side: 0.86 };            // where the rams meet the hull (a z) and the ramp (along it from the hinge)
const SLEEVE = 0.69;                                                     // the ram's cylinder, the rod sliding out of it
const PLATE = { from: HOLE[0] + 0.15, to: HOLE[0] + 1.24, out: 0.43 };  // the grilled side plates beside the hinge
const FOLD = { shut: Math.PI / 2, open: -0.11 };                         // their turn: up against the housing's wall shut, out and a little down open

// The point `down` metres along the ramp from its hinge, `across` to one side, in its slab just
// under the tread, with the ramp turned `turn` on its hinge.
const onRamp = (down, across, turn) => [across, HINGE_Y - 0.06 * Math.cos(turn) - down * Math.sin(turn), HOLE[0] - 0.06 * Math.sin(turn) + down * Math.cos(turn)];

function fit(set, ajar) {
  const turn = rampTurn(ajar);
  for (const ram of set.rams) {
    const foot = new THREE.Vector3(...onRamp(RAM.foot, ram.side * RAM.side, turn));
    const way = foot.clone().sub(ram.top);
    const length = way.length();
    const sleeve = Math.min(SLEEVE, length - 0.06);
    way.normalize();
    ram.rod.position.copy(ram.top).addScaledVector(way, length / 2);
    ram.rod.scale.set(1, length, 1);
    ram.rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    ram.sleeve.position.copy(ram.top).addScaledVector(way, sleeve / 2);
    ram.sleeve.scale.set(1, Math.max(0.01, sleeve), 1);
    ram.sleeve.quaternion.copy(ram.rod.quaternion);
    ram.clevis.position.copy(foot);
    ram.clevis.quaternion.copy(ram.rod.quaternion);
    for (const part of [ram.rod, ram.sleeve, ram.clevis]) part.visible = ajar > 0.02;
  }
  const open = Math.min(1, Math.max(0, ajar * 1.5));
  const eased = open * open * (3 - 2 * open);
  for (const plate of set.plates) {
    plate.group.rotation.z = plate.side * (FOLD.shut + (FOLD.open - FOLD.shut) * eased);
    plate.group.visible = ajar > 0.015;
  }
}

// The ramp on the hull, lowered as the doors open: it swings down on its aft edge, its lamps light
// once it is moving, the rams follow it and the housing's plates fold out.
export function doors(ajar, parts) {
  if (parts.ramp) {
    parts.ramp.rotation.x = rampTurn(ajar);
    parts.ramp.visible = ajar > 0.015;
  }
  if (parts.closed) parts.closed.traverse((child) => { child.visible = ajar <= 0.015; });   // its meshes too: the check looks for any visible mesh
  if (parts.strip) parts.strip.visible = ajar > 0.02;
  const set = fittings.get(parts);
  if (set) fit(set, ajar);
}

// The opening in the belly over the ramp, ahead of the doorway, lined so the inside of the hull
// does not show through it: dark machinery grey and unlit, as the film's bay is from outside (frames
// 16–18), two dark ribs across its ceiling and two round lamps in it; the two rams from collars in
// the hull down to the ramp's sides; and the flat grilled plates hinged along the housing's lower
// edges either side, which fold out as the ramp comes down (frame 15).
export function cockpit(g, m, parts = {}) {
  const from = THRESHOLD.ship[2] - 0.02;
  const to = HOLE[1];
  const side = RAMP_HALF + 0.015;
  const lid = Math.min(over(side, from), over(side, to)) - 0.1;
  const lining = std(TONE.machinery, { rough: 0.8, metal: 0.3, flat: false, side: THREE.DoubleSide });
  const rib = std('#2A2D32', { rough: 0.7, metal: 0.4 });
  const steel = std('#C9CFD7', { rough: 0.25, metal: 0.8, flat: false });
  const into = { walls: bin(), rib: bin(), lamp: bin() };
  quad(into.walls, [[-side, lid, from], [side, lid, from], [side, lid, to], [-side, lid, to]], [0, -1, 0]);
  for (const s of [-1, 1]) quad(into.walls, [[s * side, FLUSH, from], [s * side, FLUSH, to], [s * side, lid, to], [s * side, lid, from]], [-s, 0, 0]);
  quad(into.walls, [[-side, FLUSH, to], [side, FLUSH, to], [side, lid, to], [-side, lid, to]], [0, 0, -1]);
  for (const z of [from + 0.12, to - 0.12]) block(into.rib, [0, lid - 0.03, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [side - 0.01, 0.03, 0.04], ['+v']);
  for (const s of [-1, 1]) roundel(into.lamp, [s * 0.45, lid - 0.005, (from + to) / 2], [0, -1, 0], 0.05, 10);
  // The rows of round lamps on the housing's floor either side of the opening, lit while the ramp
  // is down (frame 15).
  for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) roundel(into.lamp, [s * (HOUSING_HALF - 0.11), FLUSH - 0.006, HOLE[0] + 0.7 + k * 1.3], [0, -1, 0], 0.045, 10);
  mesh(g, into.walls, lining, 'naboo-entry-walls');
  mesh(g, into.rib, rib, 'naboo-entry-ribs');
  mesh(g, into.lamp, basic(GLOWS.white, { fog: false }), 'naboo-entry-lamps');
  const hingeBox = bin();
  const hingePins = bin();
  cube(hingeBox, 2.16, 0.19, 0.41, 0, HINGE_Y + 0.04, HOLE[0] + 0.06);
  rod(hingePins, [-0.91, HINGE_Y + 0.014, HOLE[0]], [0.91, HINGE_Y + 0.014, HOLE[0]], 0.059, 24);
  for (const s of [-1, 1]) rod(hingePins, [s * 0.83, HINGE_Y + 0.014, HOLE[0]], [s * 1.08, HINGE_Y + 0.014, HOLE[0]], 0.084, 24);
  mesh(g, hingeBox, rib, 'naboo-ramp-hinge-box');
  mesh(g, hingePins, steel, 'naboo-ramp-hinge-pins');
  const rams = [];
  for (const s of [-1, 1]) {
    const top = new THREE.Vector3(s * RAM.side, under(RAM.side, RAM.mount) + 0.035, RAM.mount);
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 20, 1, true), steel);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.049, 1, 24), steel);
    const clevis = new THREE.Mesh(roundedBox(0.11, 0.10, 0.08, 0.012, 2), steel);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.082, 0.075, 32), steel);
    collar.position.copy(top);
    g.add(rodMesh, sleeve, clevis, collar);
    rams.push({ side: s, top, rod: rodMesh, sleeve, clevis });
  }
  // The grilled plates: each turns on a hinge along the housing's lower outer edge.
  const grid = std('#FFFFFF', { rough: 0.56, metal: 0.28, flat: false, side: THREE.DoubleSide });
  grid.map = canvasTex(64, 96, grille);
  const plates = [];
  for (const s of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(s * HOUSING_HALF, FLUSH, 0);
    g.add(group);
    const face = bin();
    quad(face, [[0, 0, PLATE.from], [s * PLATE.out, 0, PLATE.from], [s * PLATE.out, 0, PLATE.to], [0, 0, PLATE.to]], [0, -1, 0]);
    mesh(group, face, grid, 'naboo-entry-plate');
    const back = bin();
    quad(back, [[0, 0.012, PLATE.from], [s * PLATE.out, 0.012, PLATE.from], [s * PLATE.out, 0.012, PLATE.to], [0, 0.012, PLATE.to]], [0, 1, 0]);
    mesh(group, back, rib, 'naboo-entry-plate-back');
    plates.push({ side: s, group });
  }
  const set = { rams, plates };
  const ajar = parts.ramp ? parts.ramp.rotation.x / DOWN : 0;
  fit(set, Math.min(1, Math.max(0, ajar)));
  if (parts && typeof parts === 'object') fittings.set(parts, set);
  return {};
}
