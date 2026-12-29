// The console room's floors and what stands on them, cast in the corridors' metal and lit for this
// room (ironwork.js): the round platform, spokes from the console to the rim and bays of
// grating over the pipes and lamps of its underside; the pit round it, paved in plates between the
// struts and the wall, with a channel under bars where the ship's pipes run and open bays across the
// walk; the steps down to it at the back; the walkway from the doors and the landing at its head; the
// open iron stair round the wall from the landing over the ladder up to the gallery over the doors' end;
// the ladder; the rails with their padded rolls; the coral's roots where they come through the deck; the
// jump seat; and what someone who lives here has left lying. Every measurement is read from plan.js.
// The design this follows is written out in the ship's design file.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan } from './kit.js';
import { plain } from './worn.js';
import { dressed } from './shell-light.js';
import { woolly, flatPile, squarePath, cord, cordWool } from './areas/carpets.js';
import { M, look, shade, hash, yard, air, dark, lamp, FLAT, flat, sector, facing, between, cutAll, inside, plate, framed, girder, bulkhead, ball, prints, printed } from './ironwork.js';
import { PIT, LANDING, FOOT, HEAD, WIDE, LAND, DECK, WALL, STAIR, STEPS, WELL, BENCH, SEAT, PERCH, GALLERY, CLIMB, climbY, LADDER, ladderAt, rampY, BULKHEAD, PIPES, STRUTS, HOLE as OPENING } from './plan.js';

const FACE_Z = BULKHEAD.face;                       // the flat wall round the doors, which the landing meets
const WALL_FOOT = WALL - 0.02;                      // where brackets meet the wall
const PANELS = 24;                                  // the pit is paved in as many sides as the wall has panels
const STEP = TAU / PANELS;
const BAY = TAU / 12;                               // the platform's bays, between its twelve spokes
const RING = 2.18;                                  // tie ring at the inner edge of the light boxes
const LOW = -0.5;                                   // the bottom of the platform, under its machinery
const TROUGH = PIT - 0.45;                          // the floor of the hole under the walkway
const HOLE = { ...OPENING, z1: FACE_Z };            // the hole in the pit under the walkway (plan.js)
const RAIL = { r: DECK - 0.08, top: 1.0, mid: 0.55, pipe: 0.028 };
// Bearings of the posts and the starts of the four-pad runs. At the ramp
// the handrail steps down one course on the same square upright.
const GUARD = 1.21;
const SECTIONS = [
  { posts: [Math.asin((WIDE + 0.27) / RAIL.r), 0.645], top: 0.93, foam: [0.46] },
  { posts: [0.645, 1.165, 1.4], top: GUARD, foam: [0.67, 0.914] },
  { posts: [1.9, 2.18, 2.39, Math.PI - Math.asin((STEPS.half - 0.02) / RAIL.r)], top: GUARD, foam: [1.97, 2.42] },
];
const BOX_LIGHT = [1, 0, 0, 0, 0, 0, 0.9, 1, 0, 0, 0, 0.9];   // two pairs burn hot, one at the walkway's foot; the rest are out
const TREADS = 9;                                   // the open stair's treads, 0.1 m apart: no more than half that off the slope the feet walk
// The hole in the landing the ladder comes up through: either side of the ladder, and how far in.
export const HATCH = { half: LADDER.half, r0: LADDER.hatch, r1: PERCH.r1 };  // as far in from the ladder as the eye needs to come up through it
const HELM = [SEAT.eye[0], SEAT.eye[2]];             // where the pilot stands at the console, on the floor
const WELL_TOP = Math.max(WELL.foot, DECK + 0.02);  // where the well's cut in the pit starts: under the platform there is no pit
// The pit's rings from the platform's edge to the wall: the apron the struts stand in, the walk, the
// channel under its bars, and the kerb the pipes lie on.
const APRON = [DECK - 0.02, 4.7];
const WALK = [4.7, 6.24];
const CHANNEL = { r0: 6.24, r1: 6.9, deep: 0.27, a0: 1.5 * STEP, a1: TAU - 1.5 * STEP };
const KERB = [6.9, WALL + 0.13];
const FEEDS = 20;                                   // service bay beside the walkway
const OPEN = [3, 6, 9, 13, 19, FEEDS, 22];          // the panels whose stretch of the walk is an open bay
const HEADED = [14, 15, 16, 17, 18];                // and those one comes up toward from the room below: plate alone, no grating to meet the eye at the well's head
const at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const P = (a, r, y) => [r * Math.sin(a), -r * Math.cos(a), y];  // the same in the floors' own frame (ironwork.js FLAT)
const arcOf = (r, a0, a1, y, step = 0.13) => { const n = Math.max(2, Math.ceil((a1 - a0) / step)); return Array.from({ length: n + 1 }, (_, i) => P(a0 + ((a1 - a0) * i) / n, r, y)); };
// A point [x, y, z] under the platform as [x, z], moved out sideways to the well's wall if it falls
// in the well's mouth.
const offWell = ([x, , z]) => {
  const along = x * Math.sin(STAIR) + z * Math.cos(STAIR);
  const side = x * Math.cos(STAIR) - z * Math.sin(STAIR);
  if (Math.abs(side) >= WELL.wall || along < WELL.foot || along > WELL.head) return [x, z];
  const out = Math.sign(side) * WELL.wall;
  return [along * Math.sin(STAIR) + out * Math.cos(STAIR), along * Math.cos(STAIR) - out * Math.sin(STAIR)];
};

///////////////
// Drawing
///////////////

// The green the pump fills under the console: a soft ring over the middle light boxes.
function drawPool(pen, w, h) {
  const m = w / 2;
  const fill = pen.createRadialGradient(m, m, m * 0.4, m, m, m);
  fill.addColorStop(0, 'rgba(255,255,255,0)');
  fill.addColorStop(0.25, 'rgba(255,255,255,0.9)');
  fill.addColorStop(0.7, 'rgba(255,255,255,0.7)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
}

// The small plates' lettering: cut and filled in a worn enamel, some in the ship's own hand.
const enamel = (ground, ink, lines, seed = 0) => (pen, w, h) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = ink;
  pen.lineWidth = Math.max(2, h * 0.025);
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  lines.forEach((line, i) => {
    let size = (h * 0.62) / lines.length;
    pen.font = `600 ${size}px ${FACE}`;
    const wide = pen.measureText(line).width;
    if (wide > w * 0.82) { size *= (w * 0.82) / wide; pen.font = `600 ${size}px ${FACE}`; }
    pen.fillText(line, w / 2, h * (0.5 + (i - (lines.length - 1) / 2) * (0.74 / lines.length)));
  });
  for (let i = 0; i < 46; i += 1) {                   // chipped and rubbed
    pen.fillStyle = hash(i + seed) > 0.45 ? 'rgba(40,26,14,0.45)' : 'rgba(255,244,214,0.16)';
    const s = 1 + 5 * hash(i * 3.3 + seed) ** 3;
    pen.fillRect(hash(i * 1.7 + seed) * w, hash(i * 2.9 + seed) * h, s * 2.2, s);
  }
};
const scripted = (seed) => (pen, w, h) => {
  pen.fillStyle = '#5A4222';
  pen.fillRect(0, 0, w, h);
  gallifreyan(pen, w / 2, h / 2, h * 0.42, '#F0CE88', seed);
};
const dial = (pen, w, h) => {
  pen.fillStyle = '#E6D8B4';
  pen.fillRect(0, 0, w, h);
  pen.translate(w / 2, h / 2);
  for (let k = 0; k <= 20; k += 1) {
    const a = -2.2 + (k / 20) * 4.4;
    pen.strokeStyle = k > 15 ? '#A02818' : '#33241A';
    pen.lineWidth = k % 5 ? 2 : 4;
    pen.beginPath();
    pen.moveTo(Math.sin(a) * w * 0.4, -Math.cos(a) * w * 0.4);
    pen.lineTo(Math.sin(a) * w * (k % 5 ? 0.34 : 0.3), -Math.cos(a) * w * (k % 5 ? 0.34 : 0.3));
    pen.stroke();
  }
  pen.strokeStyle = '#1C1410';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(-w * 0.05, h * 0.08);
  pen.lineTo(w * 0.2, -h * 0.24);
  pen.stroke();
};
// A tartan, for the blanket folded at the end of the gallery.
const tartan = (pen, w, h) => {
  pen.fillStyle = '#6E2018';
  pen.fillRect(0, 0, w, h);
  for (const [k, ink, wide] of [[0.1, 'rgba(20,40,34,0.75)', 0.16], [0.34, 'rgba(214,176,90,0.6)', 0.02], [0.5, 'rgba(20,40,34,0.75)', 0.12], [0.72, 'rgba(230,214,180,0.5)', 0.018], [0.84, 'rgba(20,30,50,0.7)', 0.1]]) {
    pen.fillStyle = ink;
    pen.fillRect(k * w, 0, wide * w, h);
    pen.fillRect(0, k * h, w, wide * h);
  }
  pen.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 2);
};

///////////////
// Outlines
///////////////

const area = (points) => points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0) / 2;
const ccw = (points) => (area(points) < 0 ? [...points].reverse() : points);
// A piece of a ring in the frame of the bearing in its middle: 'h' half its angle there, its sides straight.
const slice = (h, r0, r1, round = 1) => [[-r0 * Math.sin(h), r0 * Math.cos(h)], [r0 * Math.sin(h), r0 * Math.cos(h)], ...Array.from({ length: round + 1 }, (_, i) => { const b = h - (2 * h * i) / round; return [r1 * Math.sin(b), r1 * Math.cos(b)]; })];
// An outline on the plan, [x, z] points, in the frame of bearing a.
const seenAt = (a, points) => ccw(points.map(([x, z]) => [-Math.cos(a) * x + Math.sin(a) * z, Math.sin(a) * x + Math.cos(a) * z]));
const onWell = (r, w) => [r * Math.sin(STAIR) + w * Math.cos(STAIR), r * Math.cos(STAIR) - w * Math.sin(STAIR)];
// What is cut out of the pit's floor: the hole under the walkway, and the well.
const CUTS = [
  [[-HOLE.x, 0], [HOLE.x, 0], [HOLE.x, 9], [-HOLE.x, 9]],
  [onWell(1.5, -WELL.half), onWell(1.5, WELL.half), onWell(WELL.head, WELL.half), onWell(WELL.head, -WELL.half)],
];
// The underside of an outline, seen from below: whole, or a border of it 'w' wide.
function soffit(c, points, z, w = 0, m = M.dull) {
  if (!w) {
    const ids = points.map(([x, y]) => c.vertex([x, y, z], [0, 0, -1], [x, y], m, 0.7));
    for (let i = 1; i < ids.length - 1; i += 1) c.tri(ids[0], ids[i + 1], ids[i]);
    return;
  }
  const inner = inside(points)(w);
  points.forEach((p, i) => { const j = (i + 1) % points.length; c.quad([...points[j], z], [...p, z], [...inner[i], z], [...inner[j], z], m, 0.75); });
}
// A flat light: a lit strip in its steel tray along x or y, from [x0, y0] to [x1, y1] at z.
function strip(c, x0, x1, y0, y1, z, m = M.strip) {
  c.steps((d) => [[x0 - 0.03 + d, y0 - 0.03 + d], [x1 + 0.03 - d, y0 - 0.03 + d], [x1 + 0.03 - d, y1 + 0.03 - d], [x0 - 0.03 + d, y1 + 0.03 - d]], [[0, z - 0.03, M.iron, 0.4], [0, z + 0.012, M.iron, 0.9], [0.01, z + 0.014, M.edge, 1], [0.03, z, M.steel, 1]], false);
  c.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], m);
}

///////////////
// The platform
///////////////

// A wheel of fine mesh over the lamp boxes. One sheet per bay, so its weave continues
// across the tie ring. The console's solid foot ends where the green comes up.
function platform(room, iron) {
  const half = BAY / 2;
  const edge = DECK - 0.075;
  iron.metal(FLAT, (c) => {
    c.turned(0, 0, [[0.99, -0.06, M.web], [0.99, 0, M.web], [0, 0, M.web]], 48, 0);
    c.turned(0, 0, [[RING + 0.022, -0.055, M.web], [RING + 0.022, 0.001, M.web], [RING - 0.022, 0.001, M.web], [RING - 0.022, -0.055, M.web]], 72, 0);
  });
  for (let k = 0; k < 12; k += 1) {
    const frame = sector((k + 0.5) * BAY);
    iron.grate(frame, slice(half, 0.98, edge, 6), { m: M.mesh, glow: BOX_LIGHT[k], z: -0.002 });
    iron.metal(sector(k * BAY), (c) => {
      c.plate(-0.031, 0.031, 0.96, edge + 0.015, -0.065, 0.006, M.web, 0.004, M.nickel);
      if (!plain) for (const r of [1.04, RING, edge - 0.04]) c.bolt(0, r, 0.006, 0.009, M.nickel);
    });
    girder(iron, at(k * BAY, 1.0, -0.155), at(k * BAY, DECK - 0.05, -0.155), 0.052, 0.19, M.web);
    // Two narrow braces behind the weave.
    iron.metal(frame, (c) => {
      for (const y of [1.57, 2.97]) {
        const w = y * Math.tan(half);
        c.plate(-w, w, y, y + 0.032, -0.06, -0.012, M.web, 0);
      }
    });
  }
  machinery(iron);
  // The rim, turned: a nosing rubbed bright, a channel with its rivets, a lip under it.
  iron.metal(FLAT, (c) => {
    c.turned(0, 0, [[3.3, -0.2, M.dull, 0.5], [3.47, -0.2, M.iron, 0.6], [3.5, -0.185, M.edge, 0.9], [3.5, -0.15, M.gun, 0.9], [3.478, -0.142, M.deep, 0.5], [3.478, -0.062, M.dull, 0.8], [3.5, -0.054, M.web, 0.9], [3.512, -0.034, M.web, 1], [3.512, -0.012, M.web, 1], [3.5, 0.0, M.nickel, 1], [edge - 0.004, 0.0015, M.web, 1], [edge - 0.004, -0.05, M.web, 0.8]], 72, 0);
  });
  for (let k = 0; k < 12; k += 1) {
    const a = (k + 0.5) * BAY;
    const [x, z] = offWell(at(a, DECK - 0.25, 0));
    const inWell = Math.abs(Math.atan2(Math.sin(a - STAIR), Math.cos(a - STAIR))) < 0.36;
    if (!inWell && Math.abs(Math.atan2(x, z)) > 0.4) bulkhead(iron, facing(at(a, 3.478, -0.102), at(a, 1, 0)), 0.034, k % 2 ? 1.1 : 0);
    if (!plain) for (const d of [-0.2, -0.13, -0.07, 0.07, 0.13, 0.2]) iron.metal(facing(at(a + d, 3.48, -0.102), at(a + d, 1, 0)), (c) => c.bolt(0, 0, 0, 0.011));
    // Its legs down to the floor below, a gusset at the head of each.
    const turn = sector(a);
    turn.setPosition(x, 0, z);
    iron.metal(turn, (c) => {
      const box = (x0, x1, y0, y1, z0, z1, m) => {
        c.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], m, [0.4, 0.4, 0.9, 0.9]);
        c.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], m, [0.4, 0.4, 0.9, 0.9]);
        c.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], m, [0.4, 0.4, 0.9, 0.9]);
        c.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], m, [0.4, 0.4, 0.9, 0.9]);
      };
      const top = -0.2;
      box(-0.065, 0.065, 0.045, 0.058, TROUGH, top, M.iron);
      box(-0.065, 0.065, -0.058, -0.045, TROUGH, top, M.iron);
      box(-0.007, 0.007, -0.045, 0.045, TROUGH, top, M.dull);
      box(-0.09, 0.09, -0.08, 0.08, top - 0.02, top, M.steel);
      box(-0.075, 0.075, -0.068, 0.068, PIT - 0.02, PIT + 0.05, M.bronze);
      for (const s of [-1, 1]) for (const z2 of [-0.32, -0.75]) c.pipe([[s * 0.035, 0.055, z2], [s * 0.035, 0.068, z2]], 0.011, M.edge, 6);
    });
  }
  // The pump's green, under the middle of the platform where its light comes up round the console's foot.
  const pool = basic('#39B89E', { opacity: 0, depthWrite: false });
  pool.map = canvasTex(128, 128, drawPool);
  const sheet = new THREE.Mesh(new THREE.CircleGeometry(RING, 40).rotateX(-Math.PI / 2), pool);
  sheet.position.y = LOW + 0.02;
  sheet.renderOrder = -2;
  room.add(sheet);
  return pool;
}

// What lies under the platform's gratings, seen down through the bars and, past the rim, from the pit: the
// pan of its underside, curved white diffusers, ring pipes and looms, a box, a drum or a valve in each.
function machinery(iron) {
  const pan = LOW;
  for (let k = 0; k < 12; k += 1) {
    const a = (k + 0.5) * BAY;
    const s = BOX_LIGHT[k];
    const glows = [[-0.55, 2.5, -0.14, 0.55, 2.5, -0.14, -s]];
    iron.metal(sector(a), (c) => {
      const points = slice(BAY / 2, 0.5, DECK - 0.1, 3);
      const n = 7;
      for (let j = 0; j < n; j += 1) {                // the pan in courses, to take the lamps' light
        const [r0, r1] = [0.5 + ((DECK - 0.6) * j) / n, 0.5 + ((DECK - 0.6) * (j + 1)) / n];
        const h = BAY / 2;
        for (let i = 0; i < 4; i += 1) {
          const [b0, b1] = [-h + (i * h) / 2, -h + ((i + 1) * h) / 2];
          c.quad([Math.sin(b0) * r0, Math.cos(b0) * r0, pan], [Math.sin(b1) * r0, Math.cos(b1) * r0, pan], [Math.sin(b1) * r1, Math.cos(b1) * r1, pan], [Math.sin(b0) * r1, Math.cos(b0) * r1, pan], shade(M.web, 0.65 + 0.4 * hash(k + i * 3 + j)), 0.7);
        }
      }
      soffit(c, points, pan - 0.03, 0, M.bronze);
      if (k % 3 === 0) {                              // a drum on its side, banded
        c.pipe([[-0.12, 2.36, pan + 0.14], [-0.12, 2.8, pan + 0.14]], 0.1, M.copper, 14, 4);
        for (const y of [2.4, 2.58, 2.76]) c.pipe([[-0.12, y - 0.012, pan + 0.14], [-0.12, y + 0.012, pan + 0.14]], 0.107, M.brass, 14);
        c.turned(-0.12, 2.58, [[0.03, pan + 0.23, M.brass, 0.8], [0.03, pan + 0.29, M.brass, 1], [0, pan + 0.3, M.brass, 1]], 10);
      } else if (k % 3 === 1) {                       // a box of relays, its lamps lit
        c.plate(-0.24, 0.12, 2.5, 2.78, pan, pan + 0.16, M.iron, 0.01);
        for (let i = 0; i < 5; i += 1) c.plate(-0.21 + i * 0.062, -0.165 + i * 0.062, 2.54, 2.68, pan + 0.16, pan + 0.19 + 0.02 * hash(i + k), i % 2 ? M.brass : M.cream, 0.004);
        for (let i = 0; i < 4; i += 1) c.turned(-0.19 + i * 0.075, 2.73, [[0.012, pan + 0.16, M.steel, 0.8], [0.01, pan + 0.17, M.steel, 1], [0, pan + 0.172, i % 3 ? M.strip : M.cold, 1]], 8);
      } else {                                        // a valve and its wheel
        const wheel = Array.from({ length: 17 }, (_, i) => [-0.05 + 0.13 * Math.cos((i / 16) * TAU), 2.62 + 0.13 * Math.sin((i / 16) * TAU), pan + 0.32]);
        c.pipe(wheel, 0.013, M.oxide, 6, 20);
        for (const b of [0.4, 0.4 + Math.PI / 2]) c.pipe([[-0.05 - 0.13 * Math.cos(b), 2.62 - 0.13 * Math.sin(b), pan + 0.32], [-0.05 + 0.13 * Math.cos(b), 2.62 + 0.13 * Math.sin(b), pan + 0.32]], 0.009, M.iron, 5);
        c.turned(-0.05, 2.62, [[0.06, pan, M.iron, 0.5], [0.06, pan + 0.12, M.iron, 0.8], [0.03, pan + 0.16, M.brass, 0.9], [0.018, pan + 0.18, M.brass, 1], [0.018, pan + 0.34, M.brass, 1], [0, pan + 0.345, M.brass, 1]], 12);
      }
    }, glows);
    if (s) iron.metal(sector(a), (c) => {
      const light = shade(M.diffuser, s);
      const end = BAY / 2 - 0.026;
      const spoke = BOX_LIGHT[(k + 1) % 12] ? 1 : -1;   // a pair is one round pool of light, its middle on the spoke between them
      const row = (u) => [RING + 0.03, 2.98].map((r, i) =>
        c.vertex([r * Math.sin(u * end), r * Math.cos(u * end), -0.13], [0, 0, 1], [(u + spoke) / 2, 2 * i - 1], light));
      let prev = row(-1);
      for (let j = 1; j <= 6; j += 1) {
        const next = row(j / 3 - 1);
        c.tri(prev[0], next[0], next[1]);
        c.tri(prev[0], next[1], prev[1]);
        prev = next;
      }
      // A central retaining strap casts a thin break across each diffuser.
      c.plate(-0.017, 0.017, RING, 3.0, -0.14, -0.092, M.web, 0);
    });
  }
  // The rings of pipe and loom, through every bay.
  const glow = BOX_LIGHT.map((s, i) => [...P(i * BAY, 2.57, -0.14), ...P((i + 1) * BAY, 2.57, -0.14), -s]);
  iron.metal(FLAT, (c) => {
    // Supply lines lie in the dark well, visible between the hub and the tie ring.
    for (const [r, y, thick, m] of [[1.34, -0.31, 0.053, M.web], [1.83, -0.29, 0.036, M.iron], [1.91, -0.34, 0.063, M.web], [2.2, -0.36, 0.034, M.web], [2.9, -0.33, 0.045, M.iron], [3.02, -0.35, 0.026, M.nickel], [3.36, -0.34, 0.055, M.web]]) c.pipe(arcOf(r, 0, TAU, y), thick, m, plain ? 5 : 7, plain ? 48 : 60);
    for (const [r, wave, thick, m] of [[1.54, 0.15, 0.023, M.rubber], [1.63, 0.085, 0.016, M.iron], [2.42, 0.05, 0.02, M.rubber], [2.47, 0.04, 0.026, M.cloth], [3.16, 0.045, 0.024, M.rubber], [3.2, 0.03, 0.017, M.copper]]) c.pipe(Array.from({ length: 49 }, (_, i) => P((i / 48) * TAU, r + wave * Math.sin(i * 1.9 + r * 9), -0.31 + 0.05 * Math.sin(i * 1.1 + r * 5))), thick, m, 5, plain ? 48 : 72);
  }, glow);
}

///////////////
// The pit
///////////////

// The pit: a ring of plates to each panel of the wall, cut away round the platform, under the walkway and
// for the well. From the platform out: the apron the struts stand in, the walk, some of it open bays of
// grating with pipes crossing under them in the ship's cold light, the channel under its bars, and the
// kerb with the pipes along the wall's foot. What lies under the bars is 'bilge', drawn only while the
// eye is over the floor: from the room below, the floor's own underside is seen.
function pit(iron, bilge) {
  for (let k = 0; k < PANELS; k += 1) {
    const a = k * STEP;
    const frame = sector(a, 0, PIT);
    const holes = CUTS.map((cut) => seenAt(a, cut));
    const whole = (points) => { const parts = cutAll(points, holes); return parts.length === 1 && Math.abs(area(parts[0]) - area(points)) < 1e-4; };
    const h = STEP / 2;
    const lay = (points, m = M.tread, how) => iron.metal(frame, (c) => { for (const part of cutAll(points, holes)) plate(c, part, m, how); });
    // The apron: two courses, their joints staggered.
    lay(slice(h, APRON[0], 4.08), M.iron);
    const [a0, a1] = [4.08, APRON[1]];
    for (const s of [-1, 1]) lay(ccw([[0, a0 * Math.cos(h)], [s * a0 * Math.sin(h), a0 * Math.cos(h)], [s * a1 * Math.sin(h), a1 * Math.cos(h)], [0, a1 * Math.cos(h)]]), M.tread);
    // The walk.
    if (OPEN.includes(k)) {
      const bay = slice(h, WALK[0] + 0.004, WALK[1] - 0.004);
      iron.metal(frame, (c) => framed(c, bay, 0.04));
      iron.grate(frame, inside(bay)(0.044), k === FEEDS ? { m: M.mesh, glow: 0 } : { glow: -0.6, turned: k % 2 === 0 });
      if (k === FEEDS) {
        bilge.metal(frame, (c) => {
          c.slab(bay, -0.18, -0.15, M.web, 0.006, M.iron);
          for (const x of [-0.29, 0.29]) strip(c, x - 0.25, x + 0.25, 4.77, 6.12, -0.06, M.white);
        });
      } else crossing(bilge, k, frame, h);
    } else {
      const mid = 5.45 + 0.12 * (hash(k * 2.3) - 0.5);
      lay(slice(h, WALK[0], mid));
      const [m0, m1] = [mid * Math.cos(h), WALK[1] * Math.cos(h)];
      const cut = (hash(k * 4.7) - 0.5) * 0.7;        // cut across where it suited
      lay(ccw([[-mid * Math.sin(h), m0], [cut, m0], [cut, m1], [-WALK[1] * Math.sin(h), m1]]));
      lay(ccw([[cut, m0], [mid * Math.sin(h), m0], [WALK[1] * Math.sin(h), m1], [cut, m1]]));
    }
    // The channel, and the kerb.
    const bars = slice(h, CHANNEL.r0, CHANNEL.r1);
    if (whole(bars) && a > CHANNEL.a0 && a < CHANNEL.a1 && !HEADED.includes(k)) {
      iron.metal(frame, (c) => framed(c, bars, 0.035, M.bronze));
      iron.grate(frame, inside(bars)(0.039), { glow: 0.95, turned: true });
      channel(bilge, k, frame, h);
    } else lay(bars, M.iron);
    lay(slice(h, KERB[0], KERB[1]), M.iron, { bolts: false });
    // The floor's underside.
    iron.metal(frame, (c) => { for (const part of cutAll(slice(h, APRON[0], WALL + 0.05), holes)) soffit(c, part, -0.034, 0, M.dull); });
  }
  // The pipes in the channel, all the way round it.
  const { a0, a1 } = CHANNEL;
  const n = 60;
  const glow = Array.from({ length: n }, (_, i) => { const [u, v] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n]; return [...P(u, 6.6, PIT - 0.22), ...P(v, 6.6, PIT - 0.22), 0.9]; });
  const near = (points, r, m, sides, segs) => {       // in short lengths, so each point asks only the lights beside it
    const parts = 12;
    for (let q = 0; q < parts; q += 1) {
      const from = Math.floor((q * (points.length - 1)) / parts);
      const to = Math.floor(((q + 1) * (points.length - 1)) / parts);
      const u = Math.floor((q * n) / parts);
      bilge.metal(FLAT, (c) => c.pipe(points.slice(from, to + 1), r, m, sides, Math.round(segs / parts)), glow.slice(Math.max(0, u - 1), u + n / parts + 1));
    }
  };
  const run = (r, y, wave = 0) => Array.from({ length: 97 }, (_, i) => P(a0 + ((a1 - a0) * i) / 96, r + wave * Math.sin(i * 1.7 + r * 11), PIT + y + wave * 0.4 * Math.sin(i * 2.3 + r)));
  near(run(6.36, -0.15), 0.05, M.copper, plain ? 5 : 8, 72);
  near(run(6.46, -0.19), 0.03, M.brass, plain ? 5 : 6, 72);
  near(run(6.78, -0.14), 0.042, M.iron, plain ? 5 : 7, 72);
  near(run(6.71, -0.13, 0.03), 0.018, M.rubber, 5, 120);
  near(run(6.7, -0.17, 0.035), 0.024, M.cloth, 5, 120);
}

// The slack in the feeds from the hold, left in loose overlapping turns
// on the apron by the walkway. The heavy hose comes back under the platform.
const SHEATH = [look('#1B1A1B', 0.05, 0.5), look('#2C2B2D', 0, 0.36), look('#565456', 0, 0.3), look('#0F0F10', 0.05, 0.55), look('#7B797A', 0, 0.26)];
function looseCable(iron) {
  const frame = sector(STEP * FEEDS, 0, PIT);
  const leads = [SHEATH[0], SHEATH[1], SHEATH[2], SHEATH[3], SHEATH[1]];
  iron.metal(frame, (c) => {
    for (let i = 0; i < leads.length; i += 1) {
      const radius = 0.023 + 0.023 * hash(i * 3.6);
      const turns = i === 2 ? 2 : 1;
      const y = 4.62 + 0.255 * i;
      const x = 0.7 * Math.sin(i * 2.4);
      const angle = 1.9 * i;
      const loop = Array.from({ length: 14 * turns + 1 }, (_, j) => {
        const a = TAU * j / 14;
        const u = (0.48 + 0.25 * hash(i)) * Math.sin(a);
        const v = -0.39 * Math.cos(a) + 0.055 * Math.sin(3 * a + i);
        return [x + u * Math.cos(angle) - v * Math.sin(angle), y + v * Math.cos(angle) + u * Math.sin(angle),
          radius + 0.006 + 0.06 * j / 14 + 0.017 * (1 + Math.sin(2 * a + i))];
      });
      const feed = 3.33 + 0.048 * i;
      const path = [[-3.48, feed, -0.41], [-3.27, feed, radius], [-2.62, feed + 0.28, radius],
        [-1.8, 4.27 + 0.18 * i, radius + 0.028], ...loop, [x + 0.93, y - 0.5, radius + 0.06],
        [1.2 + 0.08 * i, 3.98, radius], [1.05 + 0.07 * i, 3.02, radius]];
      c.pipe(path, radius, leads[i], plain ? 5 : 8, (plain ? 16 : 30) * turns + 36);
    }
    // Keep the coils low underfoot and tuck the tails into the strut's
    // roots before they reach the open stairwell.
    for (const [i, m] of [3, 1, 0, 2, 3, 4].map((n) => SHEATH[n]).entries()) {
      const r = i === 5 ? 0.019 : 0.031 + 0.009 * Math.cos(i);
      const high = r + 0.012 + 0.022 * (i % 3);
      const loop = Array.from({ length: 18 }, (_, j) => {
        const t = TAU * j / 17;
        return [1.3 + 0.44 * Math.cos(t + i * 0.38) + 0.23 * Math.sin(i * 3.6),
          4.52 + 0.26 * i + 0.64 * Math.sin(t) + 0.1 * Math.sin(3 * t + i), high + 0.016 * Math.sin(t + i)];
      });
      c.pipe([[-0.96, 3.12 + 0.04 * i, r], [0.27, 3.81 + 0.13 * i, high], [0.5, 4.21 + 0.22 * i, r],
        ...loop, [2.14, 4.62 + 0.23 * i, high], [2.62, 4.42 + 0.18 * i, r], [2.21, 3.4, r]],
        r, m, plain ? 5 : 8, plain ? 30 : 54);
    }
    // Thrown down over them, more of it than anyone has ever coiled: short turns lying every way.
    for (let i = 0; i < 9; i += 1) {
      const own = (k) => hash(i * 7.7 + k * 3.1);
      const r = 0.017 + 0.021 * own(1);
      const [x, y, turn] = [-1.15 + 0.34 * i + 0.2 * own(2), 4.62 + 1.15 * own(3), TAU * own(4)];
      const [wide, tall] = [0.38 + 0.3 * own(5), 0.17 + 0.2 * own(6)];
      const loop = Array.from({ length: 25 }, (_, j) => {
        const t = (j / 24) * TAU * 1.7;
        const [u, v] = [(wide - 0.05 * t / TAU) * Math.cos(t) + 0.05 * Math.sin(t * 2.6 + i), tall * Math.sin(t) + 0.12 * t / TAU];
        return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn), r + 0.03 + 0.05 * own(7) + 0.022 * Math.sin(t * 1.9 + i)];
      });
      const last = loop.at(-1);
      c.pipe([...loop, [last[0] + 0.3 * Math.cos(turn), last[1] + 0.2 * Math.sin(turn), r + 0.004]], r, SHEATH[i % 5], plain ? 5 : 8, plain ? 26 : 54);
    }
    // A flat bundle of it lies along the round of the walk, bound here and there.
    const lie = (i, x) => [x, Math.sqrt((6.12 - 0.062 * i) ** 2 - x * x) + 0.035 * Math.sin(x * 4.1 + i * 2.2), 0.03 + 0.028 * (i % 2) + 0.012 * Math.sin(x * 5 + i)];
    for (let i = 0; i < 7; i += 1) c.pipe(Array.from({ length: 17 }, (_, j) => lie(i, -1.5 + (3.6 * j) / 16)), 0.022 + 0.012 * hash(i * 5.3), SHEATH[(i * 2) % 5], plain ? 5 : 8, plain ? 16 : 34);
    for (const x of [-0.9, 0.35, 1.5]) c.pipe([lie(3, x), lie(3, x + 0.05)].map(([u, v, z]) => [u, v - 0.02, z]), 0.047, SHEATH[4], plain ? 6 : 10);
  }, [[-0.42, 4.8, -0.02, -0.42, 5.9, -0.02, -0.4], [0.35, 4.8, -0.02, 0.35, 5.9, -0.02, -0.4]]);
}

// A stretch of the channel under its bars: its bed and sides, the lit strip down its middle, and in
// some a junction the pipes and looms run through.
function channel(bilge, k, frame, h) {
  const z = -CHANNEL.deep;
  const [y0, y1] = [CHANNEL.r0 * Math.cos(h) + 0.02, CHANNEL.r1 * Math.cos(h) - 0.02];
  const x = (y) => y * Math.tan(h) + 0.004;
  const mid = 6.58 * Math.cos(h);
  const glows = [[-x(mid), mid, z + 0.05, x(mid), mid, z + 0.05, 1.3]];
  bilge.metal(frame, (c) => {
    const n = 4;
    for (let i = 0; i < n; i += 1) {
      const [u, v] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      c.quad([-x(u), u, z], [x(u), u, z], [x(v), v, z], [-x(v), v, z], shade(M.dull, 0.8 + 0.4 * hash(k + i)), 0.7);
    }
    c.quad([x(y0), y0, z], [-x(y0), y0, z], [-x(y0), y0, -0.02], [x(y0), y0, -0.02], M.dull, [0.5, 0.5, 0.8, 0.8]);
    c.quad([-x(y1), y1, z], [x(y1), y1, z], [x(y1), y1, -0.02], [-x(y1), y1, -0.02], M.dull, [0.5, 0.5, 0.8, 0.8]);
    for (const s of [-1, 1]) if ((s > 0 && k === 2) || (s < 0 && k === PANELS - 2)) c.quad(...(s > 0 ? [[x(y1), y1, z], [x(y0), y0, z], [x(y0), y0, 0], [x(y1), y1, 0]] : [[-x(y0), y0, z], [-x(y1), y1, z], [-x(y1), y1, 0], [-x(y0), y0, 0]]), M.dull, 0.6);
    // Hangers over the pipes.
    for (const s of [-0.5, 0.35]) c.plate(s - 0.02, s + 0.02, y0 + 0.02, y0 + 0.24, -0.095, -0.083, M.iron, 0.004, M.steel);
    if (k % 4 === 1) {
      c.plate(-0.2, 0.16, y1 - 0.24, y1 - 0.02, z, -0.075, M.bronze, 0.01);
      for (const dx of [-0.13, 0, 0.1]) c.turned(dx - 0.02, y1 - 0.13, [[0.022, -0.075, M.brass, 0.8], [0.018, -0.062, M.brass, 1], [0, -0.06, dx ? M.strip : M.cold, 1]], 10);
    } else if (k % 4 === 3) {
      c.pipe(Array.from({ length: 15 }, (_, i) => [0.1 + 0.085 * Math.cos((i / 14) * TAU), y0 + 0.13 + 0.085 * Math.sin((i / 14) * TAU), -0.06]), 0.01, M.red, 6, 18);
      c.pipe([[0.015, y0 + 0.13, -0.06], [0.185, y0 + 0.13, -0.06]], 0.007, M.iron, 5);
      c.turned(0.1, y0 + 0.13, [[0.02, -0.12, M.brass, 0.8], [0.016, -0.055, M.brass, 1], [0, -0.05, M.brass, 1]], 8);
    }
  }, glows);
  bilge.metal(frame, (c) => strip(c, -x(mid) * 0.82, x(mid) * 0.82, mid - 0.035, mid + 0.035, z + 0.035));
}

// Under an open bay of the walk: a deeper bed with pipes crossing from the platform to the wall over a
// cold lamp, slung cable, and a drip tray or a fan let into it.
function crossing(bilge, k, frame, h) {
  const z = -0.33;
  const [y0, y1] = [WALK[0] * Math.cos(h) + 0.03, WALK[1] * Math.cos(h) - 0.03];
  const x = (y) => y * Math.tan(h) - 0.02;
  const lights = [[-0.28, y0 + 0.2, z + 0.05, -0.28, y1 - 0.2, z + 0.05, -1.5], [0.42, y0 + 0.3, z + 0.05, 0.42, y1 - 0.3, z + 0.05, -1.1]];
  bilge.metal(frame, (c) => {
    const n = 6;
    for (let i = 0; i < n; i += 1) for (let j = 0; j < 4; j += 1) {
      const [u, v] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      const [s, t] = [-1 + j / 2, -1 + (j + 1) / 2];
      c.quad([s * x(u), u, z], [t * x(u), u, z], [t * x(v), v, z], [s * x(v), v, z], shade(M.dull, 0.8 + 0.4 * hash(k * 3 + i + j * 7)), 0.75);
    }
    c.quad([x(y0), y0, z], [-x(y0), y0, z], [-x(y0), y0, -0.02], [x(y0), y0, -0.02], M.dull, 0.7);
    c.quad([-x(y1), y1, z], [x(y1), y1, z], [x(y1), y1, -0.02], [-x(y1), y1, -0.02], M.dull, 0.7);
    c.quad([x(y1), y1, z], [x(y0), y0, z], [x(y0), y0, -0.02], [x(y1), y1, -0.02], M.dull, 0.7);
    c.quad([-x(y0), y0, z], [-x(y1), y1, z], [-x(y1), y1, -0.02], [-x(y0), y0, -0.02], M.dull, 0.7);
    for (const [px, r, m, dz] of [[-0.46, 0.05, M.copper, 0.12], [-0.12, 0.034, M.iron, 0.1], [0.02, 0.06, M.copper, 0.13], [0.6, 0.04, M.brass, 0.1]]) {
      c.pipe([[px, y0, z + dz], [px, y1, z + dz]], r, m, 10, 3);
      for (const y of [y0 + 0.24, y1 - 0.3]) c.pipe([[px, y - 0.02, z + dz], [px, y + 0.02, z + dz]], r + 0.014, M.steel, 10);
    }
    for (const [r, m, s] of [[0.022, M.rubber, 1], [0.017, M.cloth, 2.4], [0.026, M.rubber, 4]]) c.pipe(Array.from({ length: 8 }, (_, i) => { const u = i / 7; return [-x(y0) + 0.02 + u * 2 * (x(y0) - 0.02), y0 + 0.4 + 0.24 * s * 0.3 + 0.12 * Math.sin(u * 5 + s + k), z + 0.24 - 0.1 * Math.sin(u * Math.PI)]; }), r, m, 6, 18);
    if (k % 2) {                                      // a fan in its cowl
      c.turned(0.3, y1 - 0.42, [[0.2, z, M.iron, 0.5], [0.2, z + 0.09, M.iron, 0.9], [0.185, z + 0.1, M.edge, 1], [0.165, z + 0.1, M.steel, 1], [0.16, z + 0.02, M.deep, 0.4], [0, z + 0.02, M.deep, 0.3]], 22);
      for (let i = 0; i < 5; i += 1) { const b = (i / 5) * TAU; const on = (r, d, zz) => [0.3 + Math.cos(b + d) * r, y1 - 0.42 + Math.sin(b + d) * r, zz]; c.quad(on(0.03, 0, z + 0.06), on(0.155, -0.05, z + 0.07), on(0.155, 0.7, z + 0.035), on(0.03, 0.9, z + 0.04), M.brass, [1, 1, 0.5, 0.5]); }
      c.turned(0.3, y1 - 0.42, [[0.034, z + 0.05, M.steel, 0.8], [0.03, z + 0.085, M.steel, 1], [0, z + 0.09, M.steel, 1]], 10);
    } else {
      c.plate(0.16, 0.32, y0 + 0.5, y0 + 0.95, z, z + 0.14, M.bronze, 0.012);
      printed(c, 'script1', 0.18, 0.3, y0 + 0.64, y0 + 0.76, z + 0.142);
    }
  }, lights);
  for (const [px, u, , , v] of lights) bilge.metal(frame, (c) => strip(c, px - 0.03, px + 0.03, u, v, z + 0.035, M.cold));
}

// Round the pit's edges: the kerb round the platform's gap, the coaming either side of the well, and the
// pipes along the foot of the wall, in runs with gaps between them; the gap across from the doors is
// where the pit's floor runs on to the wall (plan.js MOUTH), and the gap behind the well's head is where
// it is walked round (PIPES).
function edges(iron) {
  const side = Math.asin((WELL.half + 0.12) / DECK);
  const door = Math.asin((HOLE.x + 0.02) / DECK);
  for (const [a0, a1] of [[door, STAIR - side], [STAIR + side, TAU - door]]) {
    // A toe board on the pit's lip, rolled over at its top.
    const n = Math.round((a1 - a0) / 0.13);
    iron.metal(FLAT, (c) => {
      const row = [[3.462, -0.05], [3.462, 0.085], [3.468, 0.1], [3.484, 0.1], [3.49, 0.085], [3.49, 0.02], [3.55, 0.004]];
      const metals = [M.gun, M.edge, M.edge, M.edge, M.gun, M.iron];
      for (let i = 0; i < n; i += 1) for (let j = 0; j < row.length - 1; j += 1) {
        const [u, v] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
        c.quad(P(v, row[j][0], PIT + row[j][1]), P(u, row[j][0], PIT + row[j][1]), P(u, row[j + 1][0], PIT + row[j + 1][1]), P(v, row[j + 1][0], PIT + row[j + 1][1]), metals[j], 0.8);
      }
    });
  }
  const mid = (WELL.head + WELL_TOP) / 2;
  const long = WELL.head - WELL_TOP + 0.2;
  for (const s of [-1, 1]) {
    const [x, z] = onWell(mid, s * (WELL.half + 0.06));
    iron.metal(sector(STAIR).setPosition(x, PIT - 0.02, z), (c) => {
      c.plate(-0.06, 0.06, -long / 2, long / 2, 0, 0.14, M.bronze, 0.012);
      if (!plain) for (let y = -long / 2 + 0.1; y < long / 2; y += 0.22) c.bolt(0, y, 0.14, 0.013);
    });
  }
  // A worn brass nosing let in across the well's head.
  iron.metal(sector(STAIR, WELL.head + 0.06, PIT), (c) => c.plate(-WELL.half + 0.02, WELL.half - 0.02, -0.03, 0.03, -0.01, 0.004, M.brass, 0.004));
  PIPES.forEach(([a0, a1], n) => {
    const r = WALL - 0.3;
    iron.metal(FLAT, (c) => {
      const ends = (rad, y, pr, m, u = a0, v = a1) => {
        const line = arcOf(rad, u, v, PIT + y, 0.09);
        // Each end turns down through the kerb.
        c.pipe([[line[0][0], line[0][1], PIT - 0.03], [line[0][0], line[0][1], PIT + y * 0.55], ...line.slice(1, -1), [line.at(-1)[0], line.at(-1)[1], PIT + y * 0.55], [line.at(-1)[0], line.at(-1)[1], PIT - 0.03]], pr, m, plain ? 7 : 14, Math.round((v - u) * 26) + 8);
      };
      ends(r + 0.02, 0.17, 0.095, M.pipe);
      ends(r - 0.2, 0.1, 0.05, M.iron, a0 + 0.05, a1 - 0.05);
      ends(r + 0.135, 0.275, 0.026, M.brass, a0 + 0.02, a1 - 0.03);   // under the lamps at the ribs' feet
      ends(r - 0.09, 0.055, 0.02, M.rubber, a0 + 0.09, a1 - 0.08);
    });
    let j = 0;
    for (let a = a0 + 0.13; a < a1 - 0.06; a += 0.235) {
      j += 1;
      iron.metal(sector(a, r, PIT), (c) => {        // a sleeper under them, and a strap over each
        c.plate(-0.035, 0.035, -0.27, 0.27, 0, 0.045, M.iron, 0.007);
        for (const [y, z, pr] of [[0.02, 0.17, 0.095], [-0.2, 0.1, 0.05]]) c.pipe(Array.from({ length: 9 }, (_, i) => { const b = (i / 8) * Math.PI; return [0, y + Math.cos(b) * (pr + 0.007), z + Math.sin(b) * (pr + 0.007)]; }).concat([[0, y - pr - 0.007, 0.04]]), 0.011, M.steel, 5, 12);
        c.plate(-0.02, 0.02, 0.125, 0.165, 0.045, 0.25, M.iron, 0.006);
        if (j % 2) for (const d of [-0.016, 0.016]) c.pipe([[d - 0.012 + 0.1, 0.02, 0.17], [d + 0.012 + 0.1, 0.02, 0.17]], 0.125, d < 0 ? M.pipe : M.bronze, 14);
      });
    }
    // On each run a valve on its standard; and a junction against the wall over the pipes, its lamp burning.
    const v = a0 + (a1 - a0) * (0.3 + 0.12 * hash(n * 3.1));
    iron.metal(sector(v, r + 0.02, PIT + 0.17), (c) => {
      c.turned(0, 0, [[0.05, 0.06, M.brass, 0.8], [0.05, 0.13, M.brass, 1], [0.03, 0.15, M.brass, 1], [0.016, 0.16, M.steel, 1], [0.016, 0.25, M.steel, 1], [0.024, 0.255, M.brass, 1], [0, 0.27, M.brass, 1]], 14);
      c.pipe(Array.from({ length: 21 }, (_, i) => [0.115 * Math.cos((i / 20) * TAU), 0.115 * Math.sin((i / 20) * TAU), 0.24]), 0.012, M.red, 7, 28);
      for (let i = 0; i < 3; i += 1) { const b = (i / 3) * Math.PI; c.pipe([[-0.112 * Math.cos(b), -0.112 * Math.sin(b), 0.24], [0.112 * Math.cos(b), 0.112 * Math.sin(b), 0.24]], 0.0075, M.iron, 5); }
    });
    // Between the two columns of roundels of a panel that has them: on none of those with other things in them.
    const clear = Array.from({ length: PANELS }, (_, k) => k + 1).filter((k) => ![2, 3, 5, 6, 9, 15, 17, 18, 20, 22].includes(k)).flatMap((k) => [k * STEP, k * STEP - TAU]).filter((a) => a > a0 + 0.1 && a < a1 - 0.1 && Math.abs(a - v) > 0.1);
    const want = a0 + (a1 - a0) * 0.72;
    if (clear.length) junction(iron, clear.sort((p, q) => Math.abs(p - want) - Math.abs(q - want))[0], n);
  });
}

// A junction box against the wall's foot: its cast case and lid, a dial, a tell-tale, its name plate, and
// the conduits that go down from it to the pipes.
function junction(iron, a, n) {
  const w = 0.29 + 0.03 * (n % 2);
  iron.metal(facing(at(a, WALL - 0.04, PIT + 0.68), at(a, -1, 0)), (c) => {
    c.plate(-w / 2, w / 2, -0.2, 0.2, 0, 0.1, M.bronze, 0.014);
    c.plate(-w / 2 + 0.025, w / 2 - 0.025, -0.175, 0.175, 0.1, 0.118, M.dull, 0.007);
    for (const x of [-1, 1]) for (const y of [-1, 1]) c.bolt(x * (w / 2 - 0.045), y * 0.155, 0.118, 0.011);
    c.turned(-0.045, 0.06, [[0.075, 0.118, M.brass, 0.7], [0.075, 0.134, M.brass, 1], [0.066, 0.14, M.edge, 1], [0.06, 0.13, M.deep, 0.5]], 20);
    printed(c, 'dial', -0.087, -0.003, 0.018, 0.102, 0.1305);
    c.turned(0.075, 0.085, [[0.022, 0.118, M.steel, 0.8], [0.019, 0.132, M.steel, 1], [0, 0.138, n % 2 ? M.cold : M.strip, 1]], 12);
    c.turned(0.075, 0.03, [[0.016, 0.118, M.black, 0.8], [0.013, 0.14, M.black, 1], [0, 0.142, M.edge, 1]], 10);
    printed(c, `box${n % 4}`, -0.11, 0.11, -0.115, -0.045, 0.1195);
    for (const [x, r, m] of [[-0.09, 0.02, M.copper], [-0.03, 0.015, M.rubber], [0.04, 0.026, M.iron], [0.1, 0.014, M.rubber]]) {
      c.turned(x, -0.2, [[0, 0, M.brass, 0.3]], 3);
      c.pipe([[x, -0.18, 0.05], [x, -0.27, 0.05], [x + 0.02, -0.38, 0.08], [x + 0.015, -0.54, 0.17], [x + 0.02, -0.7, 0.2]], r, m, plain ? 6 : 9, 12);
      c.pipe([[x, -0.225, 0.05], [x, -0.2, 0.05]], r + 0.01, M.brass, 9);
    }
  });
  bulkhead(iron, facing(at(a, WALL - 0.04, PIT + 1.02), at(a, -1, 0)), 0.04, 1.7);
}

///////////////
// The coral through the deck
///////////////

// Where each strut comes up: it has spread over the plates in a low crust whose fingers feel their
// way out and sink between them. It is the struts' own coral (shell-light.js).
function roots(iron) {
  const [sides, rings] = plain ? [36, 4] : [132, 9];
  STRUTS.forEach(({ a, r }, n) => {
    const own = (k) => hash(n * 11.3 + k * 2.9);
    const fingers = Array.from({ length: 7 }, (_, k) => {
      const b = ((k + 0.6 * own(k)) / 7) * TAU;
      return { b, long: 0.16 + 0.34 * own(k + 20) ** 1.4, wide: 0.17 + 0.12 * own(k + 40), bend: (own(k + 60) - 0.5) * 1.5 };
    });
    // On the platform's side the lip is near: there it stops short of it.
    const lip = (b) => Math.min(1, Math.max(0, (Math.sin(b) + 0.75) / 0.5));
    const near = (b) => fingers.map((one) => [one, Math.exp(-(((Math.atan2(Math.sin(b - one.b), Math.cos(b - one.b))) / one.wide) ** 2))]).reduce((p, q) => (q[1] * q[0].long > p[1] * p[0].long ? q : p));
    const edge = (b) => 0.5 + 0.09 * lip(b) + 0.03 * Math.sin(b * 3 + n) + 0.018 * Math.sin(b * 11 + n * 2.3) + near(b)[1] * near(b)[0].long * lip(b);
    const point = (b, t) => {
      const [one, much] = near(b);
      const d = 0.3 + (edge(b) - 0.3) * t;
      const turn = b + one.bend * much * lip(b) * Math.max(0, d - 0.48);
      const high = 0.1 * (1 - t) ** 2.2 + 0.05 * much * (1 - t) ** 0.8 * (0.8 + 0.2 * Math.sin(d * 31 + n)) + 0.012 * (1 - t) * Math.sin(b * 17 + d * 9) - 0.008 * t;
      return new THREE.Vector3(Math.cos(turn) * d, Math.sin(turn) * d, high);
    };
    iron.put('bone', sector(a, r, PIT), (c) => {
      const rows = Array.from({ length: rings + 1 }, (_, i) => Array.from({ length: sides + 1 }, (_, j) => {
        const [b, t] = [(j / sides) * TAU, i / rings];
        const p = point(b, t);
        const across = point(b + 0.02, t).sub(point(b - 0.02, t));
        const out = point(b, Math.min(1, t + 0.03)).sub(point(b, Math.max(0, t - 0.03)));
        const way = out.cross(across);
        if (way.z < 0) way.negate();
        way.normalize();
        return c.vertex(p.toArray(), way.toArray(), [p.x + n * 0.37, p.y + n * 0.61], M.coral, 0.5 + 0.45 * Math.min(1, t * 1.6) * (1 - 0.35 * t));
      }));
      for (let i = 0; i < rings; i += 1) for (let j = 0; j < sides; j += 1) {
        c.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
        c.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
      }
    });
  });
}

///////////////
// The walkway, the landing and the back steps
///////////////

// Mesh laid straight up the ramp and across the landing. The looms in the
// hold can be seen through it all the way to the door mat.
function causeway(iron, frame, y0, y1, half) {
  const w = half - 0.088;
  iron.grate(frame, [[-w, y0], [w, y0], [w, y1], [-w, y1]], { m: M.mesh, glow: 0, z: -0.002 });
  iron.metal(frame, (c) => {
    for (const s of [-1, 1]) {
      const edge = s * (half - 0.044);
      c.plate(edge - 0.045, edge + 0.045, y0, y1, -0.055, 0, M.web, 0.004, M.nickel);
      const bearer = s * 0.54;
      c.plate(bearer - 0.023, bearer + 0.023, y0, y1, -0.115, -0.01, M.web, 0);
      if (!plain) for (let y = y0 + 0.16; y < y1; y += 0.45) c.bolt(edge, y, 0, 0.009, M.nickel);
    }
  });
}

// A rail of pipe along 'line' (points of the room at its top), cast balls where the uprights take it, a
// lower pipe under it, and each upright of 'posts' ([x, y, z] at the top and its foot's height) bolted
// down on a flange. 'curved' where the line is a round.
function rail(iron, line, posts, { r = RAIL.pipe, curved = false, drop = RAIL.top - RAIL.mid, ends = true, second = 0 } = {}) {
  iron.metal(FLAT, (c) => {
    const top = line.map(flat);
    const run = (dz, pr, m, sides) => {
      const points = top.map(([x, y, z]) => [x, y, z - dz]);
      if (curved) c.pipe(points, pr, m, sides, Math.round(points.length * 1.6), { open: 1.2 });
      else for (let i = 1; i < points.length; i += 1) c.pipe([points[i - 1], points[i]], pr, m, sides, 1, { open: 1.2 });
      if (!curved) for (const [x, y, z] of points.slice(1, -1)) ball(c, x, y, z, pr * 1.02, m, sides);
    };
    run(0, r, M.rail, plain ? 7 : 11);
    run(drop, r * 0.62, M.rail, plain ? 6 : 8);
    if (second) run(second, r * 0.5, M.post, 7);
    if (ends) for (const [x, y, z] of [top[0], top.at(-1)]) ball(c, x, y, z, r * 1.5, M.brass, 12);
    for (const [px, py, pz, foot] of posts) {
      const [x, y, z] = flat([px, py, pz]);
      c.pipe([[x, y, foot], [x, y, z]], r * 0.72, M.post, plain ? 6 : 10, 1, { open: 1.3 });
      ball(c, x, y, z, r * 1.42, M.steel, plain ? 7 : 11);
      ball(c, x, y, z - drop, r * 1.05, M.steel, plain ? 6 : 8);
      c.turned(x, y, [[0.058, foot, M.iron, 0.4], [0.058, foot + 0.008, M.iron, 0.9], [0.053, foot + 0.012, M.edge, 1], [0.034, foot + 0.012, M.iron, 0.9], [0.03, foot + 0.05, M.post, 0.9], [r * 0.74, foot + 0.07, M.edge, 1]], plain ? 8 : 14);
      if (!plain) for (let k = 0; k < 3; k += 1) c.bolt(x + 0.045 * Math.cos(k * 2.1 + x), y + 0.045 * Math.sin(k * 2.1 + x), foot + 0.012, 0.008);
    }
  });
}

// The cut end shows a narrow ring of bright metal and the bore in shadow.
function handrail(iron, a, b) {
  const r = 0.042;
  const steel = look('#5D575E', 0.71, 0.66, -3);
  const sides = plain ? 10 : 20;
  iron.metal(FLAT, (c) => c.pipe([flat(a), flat(b)], r, steel, sides, 1, { open: 1.35 }));
  for (const [end, other] of [[a, b], [b, a]]) {
    const out = end.map((v, i) => v - other[i]);
    iron.metal(facing(end, out), (c) => {
      c.turned(0, 0, [[r, -0.001, steel], [r, 0, steel], [r - 0.004, 0.001, M.nickel],
        [r - 0.004, -0.12, M.black, 0.24], [0, -0.12, M.black, 0.08]], sides, 0);
    });
  }
}

// On the rising section the top pipe overhangs its posts. The slim bar
// between them falls away from it toward the landing. Along the landing's open side the rail runs on down to a
// low post by the wall, under the roundels beside the doors.
function walkwayRails(iron, side) {
  const end = HEAD + 0.54;
  const out = side * (LAND - 0.03);
  const x = (z) => side * (WIDE - 0.03 + (LAND - WIDE) * (z - FOOT) / (end - FOOT));
  const top = (z) => 1.39 + (z - FOOT) * 0.073;
  const posts = [FOOT + 0.18, HEAD + 0.06];
  const nose = FOOT + 0.1;                          // clear of the flared walk onto the platform
  handrail(iron, [x(nose), top(nose), nose], [out, top(end), end]);
  const fall = (z) => LANDING + GUARD - 0.31 * (z - end - 0.2);
  handrail(iron, [out, fall(end + 0.2), end + 0.2], [out, fall(FACE_Z - 0.08), FACE_Z - 0.08]);
  iron.metal(FLAT, (c) => {
    for (const z of posts) boxPost(c, x(z), -z, rampY(z), top(z), 0.041);
    const landing = [end + 0.29, FACE_Z - 0.15];
    const lower = posts.map((z) => [x(z), -z, 0.805 - 0.018 * (z - FOOT)]);
    c.pipe(lower, 0.016, M.hand, 9);
    c.pipe(posts.map((z) => [x(z), -z, 0.514 - 0.108 * (z - FOOT)]), 0.012, M.oxide, 8);
    const mid = landing.map((z) => [out, -z, LANDING + 0.455 * (fall(z) - LANDING)]);   // under it, as far down everywhere
    c.pipe([lower[1], mid[0]], 0.016, M.hand, 9);
    for (const z of landing) boxPost(c, out, -z, LANDING, fall(z), 0.033);
    c.pipe(mid, 0.016, M.hand, 9);
  });
}

// The walkway down from the landing to the platform, on girders over the hold.
function walkway(iron) {
  const rise = Math.atan2(LANDING, HEAD - FOOT);
  const long = Math.hypot(LANDING, HEAD - FOOT);
  const [s, c0] = [Math.sin(rise), Math.cos(rise)];
  const ramp = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, s, c0), new THREE.Vector3(0, c0, -s)).setPosition(0, 0.0, FOOT);
  causeway(iron, ramp, 0, long, WIDE);
  const landing = sector(0, 0, LANDING);
  causeway(iron, landing, HEAD, FACE_Z, LAND);
  // A sill over each joint: at the platform's edge, and where the ramp meets the landing.
  iron.metal(sector(0, 0, 0.004), (c) => { c.plate(-WIDE - 0.05, WIDE + 0.05, FOOT - 0.12, FOOT + 0.05, -0.03, 0.006, M.web, 0.006, M.nickel); if (!plain) for (let x = -1.1; x <= 1.1; x += 0.22) c.bolt(x, FOOT - 0.07, 0.006, 0.01, M.nickel); });
  iron.metal(landing, (c) => { c.plate(-WIDE, WIDE, HEAD - 0.03, HEAD + 0.05, -0.02, 0.005, M.web, 0.004, M.nickel); });
  for (const x of [-1, 1]) {
    girder(iron, [x * (WIDE + 0.04), -0.13, FOOT], [x * (WIDE + 0.04), LANDING - 0.13, HEAD], 0.08, 0.26, M.gun);
    girder(iron, [x * (LAND + 0.04), LANDING - 0.13, HEAD], [x * (LAND + 0.04), LANDING - 0.13, FACE_Z], 0.08, 0.26, M.gun);
    // Legs in the hole, tied across.
    for (const [z, top, px] of [[HEAD + 0.4, LANDING - 0.27, LAND - 0.3], [FACE_Z - 0.3, LANDING - 0.27, LAND - 0.3], [(FOOT + HEAD) / 2, rampY((FOOT + HEAD) / 2) - 0.27, WIDE - 0.2]]) {
      girder(iron, [x * px, TROUGH, z], [x * px, top, z], 0.12, 0.12, M.iron);
      girder(iron, [x * px, top - 0.02, z - 0.1], [x * px, top - 0.02, z + 0.1], 0.16, 0.04, M.bronze);
    }
    girder(iron, [x * (LAND - 0.3), PIT - 0.2, HEAD + 0.4], [x * (LAND - 0.3), LANDING - 0.4, FACE_Z - 0.3], 0.05, 0.05);
    girder(iron, [x * (LAND - 0.3), LANDING - 0.4, HEAD + 0.4], [x * (LAND - 0.3), PIT - 0.2, FACE_Z - 0.3], 0.05, 0.05);
    // A lamp on the landing's side, over the pit.
    bulkhead(iron, facing([x * (LAND + 0.034), LANDING - 0.13, 5.5], [x, 0, 0]), 0.034, 1.5);   // set back in the girder, clear of who walks under it
  }
  girder(iron, [-LAND, LANDING - 0.13, HEAD + 0.02], [LAND, LANDING - 0.13, HEAD + 0.02], 0.08, 0.24, M.gun);
  for (let k = 0; k < 4; k += 1) { const z = HEAD + 0.5 + k * 0.72; girder(iron, [-LAND, LANDING - 0.22, z], [LAND, LANDING - 0.22, z], 0.06, 0.09); }
  for (let k = 0; k < 3; k += 1) { const z = FOOT + 0.2 + k * 0.45; girder(iron, [-WIDE, rampY(z) - 0.23, z], [WIDE, rampY(z) - 0.23, z], 0.06, 0.09); }
  for (const side of [-1, 1]) walkwayRails(iron, side);
}

// The steps down from the back of the platform into the pit: five framed treads of grating with worn
// brass nosings lit under their lips, between channel stringers, a rail each side.
function backSteps(iron) {
  const count = 5;
  const run = (STEPS.top - STEPS.bottom) / (count + 1);
  const wide = STEPS.half;
  // Seen from the foot, looking in: x across, y toward the platform.
  const frame = (y, z) => new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)).setPosition(0, y, z);
  for (let i = 0; i < count; i += 1) tread(iron, frame((PIT * (i + 1)) / (count + 1), STEPS.top - (i + 1) * run), [[-wide, -run / 2 - 0.012], [wide, -run / 2 - 0.012], [wide, run / 2 + 0.012], [-wide, run / 2 + 0.012]], 0);
  // The head of the steps, level with the platform, from inside its edge to the first tread.
  const head = [[-wide, STEPS.top - run / 2 + 0.02], [wide, STEPS.top - run / 2 + 0.02], [wide, STEPS.top + 0.2], [-wide, STEPS.top + 0.2]];
  iron.metal(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)).setPosition(0, 0.003, 0), (c) => {
    const p = ccw(head.map(([x, z]) => [x, -z]));
    plate(c, p, M.tread);
    c.plate(-wide, wide, -(STEPS.top - run / 2 + 0.02) - 0.02, -(STEPS.top - run / 2 + 0.02) + 0.035, -0.05, 0.002, M.brass, 0.008);
  });
  for (const sx of [-1, 1]) {
    girder(iron, [sx * (wide + 0.035), -0.14, STEPS.top + 0.06], [sx * (wide + 0.035), PIT - 0.06, STEPS.bottom + 0.02], 0.06, 0.28, M.gun);
    const x = sx * (wide - 0.02);
    const foot = (z) => PIT * Math.min(1, Math.max(0, (STEPS.top - z) / (STEPS.top - STEPS.bottom)));
    const zs = [STEPS.top + 0.06, (STEPS.top + STEPS.bottom) / 2, STEPS.bottom];
    rail(iron, zs.map((z) => [x, foot(z) + RAIL.top, z]), zs.map((z) => [x, foot(z) + RAIL.top, z, foot(z)]));
  }
  lamp(0, PIT + 0.35, STEPS.top - 0.15, 0.8);
}

// One open tread: its outline in its own frame, the edge from its point 'front' on facing who climbs it. A
// brass nosing along that edge with a row of small lit slots under its lip, and grating in a frame behind.
function tread(iron, frame, points, front, { glow = 0.55, slots = 16, bottom = true } = {}) {
  const [a, b] = [points[front], points[(front + 1) % 4]];
  const [d, c0] = [points[(front + 3) % 4], points[(front + 2) % 4]];
  const lip = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * 0.05) / l, p[1] + ((q[1] - p[1]) * 0.05) / l]; };
  const [e, g] = [lip(a, d), lip(b, c0)];
  const nose = [a, b, g, e];
  const rest = [e, g, c0, d];
  iron.metal(frame, (c) => {
    c.slab(nose, -0.045, 0.004, M.brass, 0.009, M.edge);
    framed(c, rest, 0.026, M.iron);
    // Its sides and underside.
    rest.forEach((p, i) => { if (i === 0) return; const q = rest[(i + 1) % 4]; c.quad([...p, -0.04], [...q, -0.04], [...q, 0], [...p, 0], M.iron, 0.7); });
    if (bottom) { soffit(c, rest, -0.042, 0.03, M.iron); soffit(c, nose, -0.046, 0, M.dull); }
    if (plain) return;
    const n = [(b[1] - a[1]), -(b[0] - a[0])];
    const l = Math.hypot(...n);
    const off = [(n[0] / l) * 0.0015, (n[1] / l) * 0.0015];
    for (let k = 0; k < slots; k += 1) {
      const on = (u, z) => [a[0] + (b[0] - a[0]) * u + off[0], a[1] + (b[1] - a[1]) * u + off[1], z];
      const [u, v] = [(k + 0.22) / slots, (k + 0.78) / slots];
      c.quad(on(u, -0.036), on(v, -0.036), on(v, -0.018), on(u, -0.018), shade(M.strip, 0.75 + 0.35 * hash(k * 3.1 + a[1])));
    }
  });
  iron.grate(frame, inside(rest)(0.03), { glow });
}

///////////////
// The rails round the platform
///////////////

// Welded box posts, brown with old rust, their corners knocked bare.
const UPRIGHT = look('#4C3B34', 0.5, 0.42);
function boxPost(c, x, y, foot, top, half = 0.026) {
  const plate = (w, z0, z1) => c.plate(x - w, x + w, y - w, y + w, z0, z1, UPRIGHT, 0.003, RUBBED);
  plate(0.048, foot - 0.01, foot + 0.016);
  plate(half, foot, top - 0.009);
}

// The two runs have exposed pipe between the pads. Offcuts of lagging on
// the lower rails are secured with short turns of aluminium tape.
function platformRails(iron) {
  for (const { posts, top, foam } of SECTIONS) {
    const [a0, a1] = [posts[0], posts.at(-1)];
    iron.metal(FLAT, (c) => {
      const pipe = (u, v, y, r, m) => {
        const n = Math.max(1, Math.ceil((v - u) / 0.055));
        c.pipe(arcOf(RAIL.r, u, v, y, 0.055), r, m, plain ? 6 : 12, n, { open: 1.35 });
      };
      pipe(a0, a1, top, RAIL.pipe, M.hand);
      for (const a of top < GUARD ? posts.slice(0, -1) : posts) boxPost(c, ...P(a, RAIL.r, 0), top);
      for (const y of [top - 0.33, top - 0.66]) {
        pipe(a0, a1, y, 0.013, M.oxide);
        for (let j = 1; j < posts.length; j += 1) {
          const lo = posts[j - 1] + 0.009;
          const hi = posts[j] - 0.009;
          const mid = (hi + lo) / 2;
          const length = Math.min(0.073, (hi - lo) / 2 - 0.045);
          pipe(mid - length, mid + length, y, 0.027, M.lagging);
          pipe(lo, lo + 0.044, y, 0.024, M.black);
          pipe(hi - 0.035, hi, y, 0.024, M.black);
          for (const a of [lo + 0.01, hi - 0.022]) pipe(a, a + 0.012, y, 0.025, M.tape);
        }
      }
      const n = Math.ceil((a1 - a0) / 0.08);
      for (let i = 0; i < n; i += 1) {
        const [u, v] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
        const row = [[3.462, 0.0], [3.462, 0.07], [3.452, 0.078], [3.442, 0.07], [3.442, 0.0]];
        row.slice(1).forEach(([r, y], j) => c.quad(P(u, row[j][0], row[j][1]), P(v, row[j][0], row[j][1]), P(v, r, y), P(u, r, y), j % 3 ? M.oxide : M.web, 0.85));
      }
    });
    for (const from of foam) {
      let start = from;
      for (let k = 0; k < 4; k += 1) {
        const seed = from * 57 + k;
        const long = 0.121 + 0.028 * (hash(seed) - 0.5);
        const a = start + long / (2 * RAIL.r);
        iron.metal(facing(at(a, RAIL.r, top), [Math.cos(a), 0, -Math.sin(a)]), (c) => pad(c, long, k, seed));
        start += long / RAIL.r;
      }
    }
  }
}

// A folded square of foam about z. Squeeze the corners where the string bites,
// let the loose bottom edge sag, and carry the cut faces right in to the pipe.
function pad(c, long, k, seed) {
  const sides = plain ? 12 : 20;
  const tone = shade(M.foam, 0.8 + 0.22 * hash(seed * 5.7));
  const radius = 0.061 + 0.008 * hash(seed * 2.9);
  const skew = 0.32 * (hash(seed * 4.1) - 0.5);
  const torn = k === 0 || k === 3;
  const dent = (u, y) => Math.exp(-((u - 0.35 * Math.cos(seed)) ** 2 + (y - 0.22) ** 2) * 17) * hash(seed * 8);
  const crease = (u, y) => Math.exp(-((y + 0.46 + 0.14 * Math.sin(seed + u * 2)) ** 2) / 0.035);
  const surface = (u, b) => {
    const x = Math.cos(b), y = Math.sin(b);
    const end = Math.abs(u) ** 5;
    const bite = (u < 0 ? k > 0 : k < 3) ? 0.16 : 0.06;
    const fold = Math.max(0, -y) ** 3 * (0.009 + 0.015 * hash(seed * 3));
    const sag = torn ? Math.max(0, k === 0 ? -u : u) ** 2 * 0.018 : 0;
    const d = radius * (1 - bite * end + 0.035 * Math.sin(5 * b + seed + u * 2)) / (x ** 4 + y ** 4) ** 0.25;
    return [x * (d - 0.009 * crease(u, y) - 0.018 * dent(u, y)), (y + skew * x) * d - fold * (1 - end) - sag, u * long / 2];
  };
  const cuts = plain ? [-1, -0.85, 0, 0.85, 1] : [-1, -0.91, -0.73, -0.46, -0.23, 0, 0.23, 0.46, 0.73, 0.91, 1];
  const rows = cuts.map((u) => {
    const end = Math.abs(u) ** 5;
    return Array.from({ length: sides + 1 }, (_, j) => {
      const b = TAU * j / sides;
      const p = surface(u, b);
      // Follow each dent around the fold, even where the free end droops.
      const across = new THREE.Vector3(...surface(u, b + 0.02)).sub(new THREE.Vector3(...surface(u, b - 0.02)));
      const along = new THREE.Vector3(...surface(u + 0.02, b)).sub(new THREE.Vector3(...surface(u - 0.02, b)));
      const n = across.cross(along).normalize();
      const y = Math.sin(b);
      const light = 1 - 0.58 * dent(u, y) - 0.32 * crease(u, y);
      const open = (0.84 + 0.15 * y) * (1 - 0.45 * end) * light;
      return c.vertex(p, n.toArray(), [b * radius, u * long / 2], tone, open, -0.31 * light);
    });
  });
  for (let i = 1; i < rows.length; i += 1) for (let j = 0; j < sides; j += 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    c.tri(a[j], a[j + 1], b[j + 1]);
    c.tri(a[j], b[j + 1], b[j]);
  }
  for (const s of [-1, 1]) for (let j = 0; j < sides; j += 1) {
    const a = s * TAU * j / sides, b = s * TAU * (j + 1) / sides;
    const core = (v) => [0.027 * Math.cos(v), 0.027 * Math.sin(v), s * long * 0.49];
    c.quad(surface(s, a), surface(s, b), core(b), core(a), tone, [0.9, 0.9, 0.48, 0.48]);
  }
  if (k < 3) {
    const loop = Array.from({ length: sides + 1 }, (_, i) => surface(1, TAU * i / sides));
    c.pipe(loop, 0.0035, M.string, 5, sides);
    if (!plain) {
      const [x, y, z] = surface(1, 3.68);
      c.pipe([[x, y, z], [x - 0.008, y - 0.005, z + 0.003], [x - 0.013, y - 0.016, z - 0.007],
        [x - 0.008, y - 0.024, z - 0.009]], 0.002, M.string, 5, 5);
    }
  }
  if (torn && !plain) {
    // A split through the foam leaves a thick, ragged lip under the last tie.
    const sign = k === 0 ? -1 : 1;
    const flap = Array.from({ length: 8 }, (_, i) => {
      const u = sign * (1.29 * i / 7 - 0.34);
      const [x, y, z] = surface(u, 3.92);
      const drop = Math.sin(i * Math.PI / 7) * (0.019 + 0.014 * hash(seed + i));
      return [[x + 0.008, y + 0.015, z], [x - 0.004, y - drop, z],
        [x + 0.017, y - drop + 0.004, z], [x + 0.026, y + 0.009, z]];
    });
    if (sign < 0) flap.reverse();
    for (let i = 1; i < flap.length; i += 1) for (let j = 0; j < 3; j += 1) {
      c.quad(flap[i - 1][j], flap[i - 1][j + 1], flap[i][j + 1], flap[i][j], tone, j === 1 ? 0.65 : [0.45, 0.93, 0.93, 0.45]);
    }
  }
}

///////////////
// The stair and the gallery
///////////////

const BLACK_IRON = look('#211F27', 0.32, 0.38);
const RUBBED = look('#46404A', 0.55, 0.56);
const TREAD_BLACK = look('#0F0F12', 0.15, 0.4);

// Open flight around the wall: narrow black treads as thin as a plate, the gaps between them closed with a wide net of
// thin wire that the wall behind shows through, held in two slender round stringers that follow its curve.
function stairAndGallery(iron) {
  const run = (CLIMB.head - CLIMB.foot) / TREADS;
  const slope = (a) => climbY(Math.sin(a), Math.cos(a));
  const span = (u, v, n) => Array.from({ length: n }, (_, i) => u + ((v - u) * i) / (n - 1));
  const flight = span(CLIMB.foot, CLIMB.head, TREADS + 1);
  const net = look('#1B1A22', 0.25, 0.33, 2);
  for (let k = 0; k < TREADS; k += 1) {
    const a = flight[k] + run / 2;
    const frame = sector(a, 0, slope(a));
    const lift = (slope(flight[k + 1]) - slope(flight[k])) / 2;
    iron.put('grate', frame, (c) => {                // the net runs with the slope the feet walk, just under it
      const ids = slice(run / 2, CLIMB.r0, CLIMB.r1).map(([x, y]) => c.vertex([x, y, -0.016 - Math.sign(x) * lift], [0, 0, 1], [x, y], net, 0.6));
      for (let i = 1; i < ids.length - 1; i += 1) c.tri(ids[0], ids[i], ids[i + 1]);
    });
    iron.metal(frame, (c) => {
      const board = slice(run * 0.16, CLIMB.r0 - 0.01, CLIMB.r1 + 0.01);
      c.slab(board, -0.026, 0.003, TREAD_BLACK, 0.005, RUBBED);
      soffit(c, board, -0.026, 0, BLACK_IRON);
    });
  }
  iron.metal(FLAT, (c) => {
    for (const r of [CLIMB.r0 - 0.018, CLIMB.r1 + 0.018]) {
      c.pipe(flight.map((a) => P(a, r, slope(a) - 0.034)), 0.034, BLACK_IRON, plain ? 8 : 14, 28);
    }
    // Loose tails of the lamp wiring, slung from one rung to another.
    for (const [start, end, r, sag] of [[0, 2, 5.13, 0.31], [2, 6, 6.86, 0.28], [5, 8, 4.82, 0.32], [5, 8, 4.91, 0.27]]) {
      const lead = span(0, 1, 9).map((t) => {
        const a = CLIMB.foot + (0.5 + start + t * (end - start)) * run;
        return P(a, r + 0.11 * Math.sin(5 * t), slope(a) - 0.028 - sag * 4 * t * (1 - t));
      });
      c.pipe(lead, 0.011, M.black, plain ? 5 : 7, 16);
    }
  });
  // An inspection lamp hung from adjacent rungs, with a guard in the middle.
  const light = flight[4];
  const reach = 5.88;
  const half = reach * Math.sin(run / 2);
  iron.metal(sector(light, reach, slope(light)), (c) => {
    for (const s of [-1, 1]) {
      const x = s * half;
      const y = -s * 0.05;
      c.pipe([[x, 0, y - 0.03], [x, 0, y - 0.173]], 0.013, BLACK_IRON, 7);
      c.pipe([[x - 0.023, 0, y - 0.173], [x + 0.023, 0, y - 0.173]], 0.059, BLACK_IRON, 10);
    }
    c.pipe([[-half, 0, -0.123], [half, 0, -0.223]], 0.047, M.strip, 12);
    c.pipe([[-0.012, 0, -0.17], [0.012, 0, -0.176]], 0.051, BLACK_IRON, 10);
  });
  lamp(...at(light, reach, slope(light) - 0.19), 0.52);
  // A narrow service ladder hangs from a crosspiece at the foot.
  iron.metal(facing(at(CLIMB.foot, WALL - 0.22, 0), at(CLIMB.foot, -1, 0)), (c) => {
    c.plate(-0.22, 0.22, PERCH.y - 0.14, PERCH.y - 0.08, 0.11, 0.16, BLACK_IRON, 0.004, RUBBED);
    for (const x of [-0.19, 0.19]) {
      c.bolt(x, PERCH.y - 0.11, 0.16, 0.012, RUBBED);
      c.pipe([[x, PIT, 0], [x, PERCH.y - 0.32, 0], [x, PERCH.y - 0.14, 0.015], [x, PERCH.y - 0.11, 0.13]], 0.021, BLACK_IRON, 8, 24);
      c.plate(x - 0.044, x + 0.044, PIT, PIT + 0.04, -0.05, 0.05, RUBBED, 0.003, BLACK_IRON);
    }
    for (let y = PIT + 0.27; y < PERCH.y - 0.17; y += 0.27) c.pipe([[-0.19, y, 0], [0.19, y, 0]], 0.018, BLACK_IRON, 8);
  });
  // The landing and the gallery in panels, the hatch cut out of the one over the ladder.
  const hatch = [[LADDER.a - HATCH.half, HATCH.r0], [LADDER.a + HATCH.half, HATCH.r0], [LADDER.a + HATCH.half, HATCH.r1 + 0.2], [LADDER.a - HATCH.half, HATCH.r1 + 0.2]].map(([a, r]) => [r * Math.sin(a), r * Math.cos(a)]);
  for (const [from, to, y, r0, r1, n, holes] of [[PERCH.end, CLIMB.foot, PERCH.y, PERCH.r0, PERCH.r1, 3, [hatch]], [CLIMB.head, GALLERY.end, GALLERY.y, GALLERY.r0, GALLERY.r1, 3, []]]) {
    const w = (to - from) / n;
    const cuts = [r0, r0 + 0.42, r0 + 1.42, r1 - 0.42, r1];
    for (let k = 0; k < n; k += 1) {
      const a = from + (k + 0.5) * w;
      const frame = sector(a, 0, y);
      for (let j = 0; j < cuts.length - 1; j += 1) {
        const points = slice(w / 2, cuts[j], cuts[j + 1]);
        const parts = cutAll(points, holes.map((hole) => seenAt(a, hole)));
        const grated = j === 2 ? k % 2 === 0 : j === 1 ? k % 2 === 1 : false;
        for (const part of parts) {
          iron.metal(frame, (c) => {
            if (grated) { framed(c, part, 0.03, M.iron); soffit(c, part, -0.042, 0.035, M.iron); }
            else { plate(c, part, j === 3 ? M.iron : M.tread); soffit(c, part, -0.034, 0, M.dull); }
          });
          if (grated) iron.grate(frame, inside(part)(0.034), { glow: 0.5, turned: k % 2 === 0 });
        }
      }
      // The toe board on the inner edge, and the curb under it.
      iron.metal(frame, (c) => {
        const [x, yy] = [r0 * Math.sin(w / 2), r0 * Math.cos(w / 2)];
        c.plate(-x, x, yy - 0.055, yy - 0.035, -0.2, 0.09, M.gun, 0.004);
        if (!plain) for (const d of [-0.62, 0, 0.62]) c.bolt(d * x, yy - 0.045, 0.088, 0.008);
        c.quad([-x, yy - 0.055, -0.2], [x, yy - 0.055, -0.2], [x, yy - 0.055, 0.086], [-x, yy - 0.055, 0.086], M.gun, 0.9);
        c.quad([-x, yy - 0.057, -0.06], [x, yy - 0.057, -0.06], [x, yy - 0.057, -0.045], [-x, yy - 0.057, -0.045], M.brass, 1);
      });
    }
    // The girders along both edges and across the ends.
    const m = 6;
    for (const r of [r0 - 0.02, r1 + 0.03]) for (let i = 0; i < m; i += 1) girder(iron, at(from + ((to - from) * i) / m, r, y - 0.12), at(from + ((to - from) * (i + 1)) / m, r, y - 0.12), 0.05, 0.15, M.gun);
    for (const a of [from, to]) girder(iron, at(a, r0 - 0.03, y - 0.12), at(a, WALL_FOOT, y - 0.12), 0.07, 0.15, M.gun);
  }
  // Round the hatch, rubbed bright by hands.
  for (const s of [-1, 1]) girder(iron, at(LADDER.a + s * HATCH.half, HATCH.r0, PERCH.y - 0.04), at(LADDER.a + s * HATCH.half, PERCH.r1, PERCH.y - 0.04), 0.045, 0.09, M.brass);
  girder(iron, at(LADDER.a - HATCH.half, HATCH.r0, PERCH.y - 0.04), at(LADDER.a + HATCH.half, HATCH.r0, PERCH.y - 0.04), 0.045, 0.09, M.brass);
  // Only the landings need the deep brackets. The flight spans between them.
  const NOTICE = -6 * STEP;                          // the bell's notice hangs in the middle of this one: its bracket goes to the rib beside
  const brackets = [];
  // One to each of the wall's panels, up its middle, so none stands before a roundel.
  for (let a = -8 * STEP; a < GALLERY.end; a += STEP) {
    if (a <= PERCH.end + 0.03 || (a >= CLIMB.foot && a <= CLIMB.head) || Math.abs(a - LADDER.a) <= HATCH.half + 0.04) continue;
    brackets.push(Math.abs(a - NOTICE) < 0.01 ? [a + STEP / 2, PERCH.y - 0.23, true] : [a, slope(a) - 0.23]);
  }
  brackets.forEach(([a, y, ribbed], k) => {
    girder(iron, at(a, WALL_FOOT, y), at(a, PERCH.r0 - 0.04, y), 0.07, 0.1, M.gun);
    girder(iron, at(a, WALL_FOOT - 0.03, y - 0.62), at(a, PERCH.r0 + 0.75, y - 0.07), 0.05, 0.06, M.iron);
    if (!ribbed) iron.metal(facing(at(a, WALL_FOOT - 0.01, y - 0.3), at(a, -1, 0)), (c) => {
      c.plate(-0.09, 0.09, -0.42, 0.4, 0, 0.022, M.dull, 0.006);
      for (const x of [-0.06, 0.06]) for (const z of [-0.37, -0.1, 0.12, 0.35]) c.bolt(x, z, 0.022, 0.014);
    });
    if (k % 2 === 0) bulkhead(iron, facing(at(a + 0.03, 5.9, y - 0.05), [0, -1, 0], at(a, 1, 0)), 0.06, 1.1, 0.12);
  });
  // The rail on the inner edge: from the wall across the landing's far end, along it, up the stair, along
  // the gallery and across its end to the wall. Off the walk by as much as feet stopped at its edge need.
  const r = PERCH.r0 - 0.06;
  const top = (a) => at(a, r, slope(a) + RAIL.top);
  const foot = (p) => climbY(p[0], p[2]);
  const pipe = 0.021;
  const low = at(PERCH.end + 0.04, PERCH.r1 + 0.28, PERCH.y + RAIL.top);
  const high = at(GALLERY.end - 0.04, GALLERY.r1 + 0.28, GALLERY.y + RAIL.top);
  const [corner, last] = [top(PERCH.end + 0.04), top(GALLERY.end - 0.04)];
  const posted = (list) => list.map((p) => [...p, foot(p)]);
  const between2 = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
  rail(iron, [low, corner], posted([between2(low, corner, 0.1), between2(low, corner, 0.55)]), { r: pipe, second: 0.7 });
  rail(iron, span(PERCH.end + 0.04, CLIMB.foot, 7).map(top), posted([top(PERCH.end + 0.04), top(-1.68), top(CLIMB.foot)]), { r: pipe, curved: true, second: 0.7 });
  iron.metal(FLAT, (c) => {
    for (const h of [RAIL.top, RAIL.mid]) c.pipe(flight.map((a) => P(a, r, slope(a) + h)), h === RAIL.top ? 0.014 : 0.008, BLACK_IRON, 8, 18);
    for (const a of [flight[3], flight[6]]) c.pipe([P(a, r, slope(a) - 0.04), flat(top(a))], 0.01, BLACK_IRON, 7);
  });
  rail(iron, span(CLIMB.head, GALLERY.end - 0.04, 7).map(top), posted([top(CLIMB.head), top(-0.55), top(GALLERY.end - 0.04)]), { r: pipe, curved: true, second: 0.7 });
  rail(iron, [last, high], posted([between2(last, high, 0.45), between2(last, high, 0.9)]), { r: pipe, second: 0.7 });
}

///////////////
// The ladder
///////////////

// Flat iron stiles and treads through the hatch. Keep the head and foot
// in separate groups so each end can be worked from its own floor.
function ladder(room, iron) {
  const a = LADDER.a;
  const r = LADDER.wall - 0.02;
  const top = PERCH.y + 1.0;
  // The foot's group is the lowest 1.5 m only: the owner stands under a metre off the wall to work
  // it, and a group much taller would hold the eye inside its surrounds, where nothing near is
  // pointed at (cabin.js aimAt).
  const rungs = Array.from({ length: Math.floor((top - 0.35 - PIT) / 0.3) + 1 }, (_, i) => PIT + 0.3 + i * 0.3);
  const cuts = [PIT, PIT + 1.5, PERCH.y - 0.3, top];
  const names = ['tardis-ladder-foot', null, 'tardis-ladder-head'];
  const groups = [];
  names.forEach((name, i) => {
    const [y0, y1] = [cuts[i], cuts[i + 1]];
    const mid = (y0 + y1) / 2;
    let own = iron;
    let to = facing(at(a, r, 0), at(a, -1, 0));
    if (name) {
      const group = new THREE.Group();
      group.name = name;
      group.position.set(...at(a, r, mid));
      room.add(group);
      groups.push(group);
      own = yard(group, name);
      to = facing([0, -mid, 0], at(a, -1, 0));
    }
    own.metal(to, (c) => {                            // x across, y up, z into the room
      const half = 0.325;
      for (const x of [-half, half]) {
        c.plate(x - 0.026, x + 0.026, y0, y1, -0.058, 0.028, BLACK_IRON, 0.003, RUBBED);
        for (const y of [PIT + 0.4, 0.6, PERCH.y + 0.7]) if (y >= y0 && y < y1) {
          c.plate(x - 0.033, x + 0.033, y - 0.035, y + 0.035, -(WALL_FOOT + 0.04 - r), -0.058, BLACK_IRON, 0.004, RUBBED);
          c.bolt(x, y, 0.028, 0.016, RUBBED);
        }
      }
      for (const y of rungs) if (y >= y0 && y < y1) {
        c.plate(-half + 0.025, half - 0.025, y - 0.022, y + 0.022, -0.052, 0.022, BLACK_IRON, 0.003, RUBBED);
        for (const x of [-half, half]) c.bolt(x, y, 0.028, 0.012, BLACK_IRON);
      }
    });
    if (name) own.done();
  });
  // Slack power leads beside the hatch, clamped to the underside.
  iron.metal(facing(at(a, r, 0), at(a, -1, 0)), (c) => {
    for (const x of [0.41, 1.02]) c.plate(x - 0.04, x + 0.04, PERCH.y - 0.092, PERCH.y, 0.3, 0.43, BLACK_IRON, 0.005, RUBBED);
    for (const [i, radius] of [0.026, 0.018, 0.012].entries()) {
      const z = 0.13 + i * 0.035;
      c.pipe([[0.41, PERCH.y - 0.05, z + 0.2], [0.445, 1.35, z], [0.51, 1.17 + i * 0.03, z],
        [0.67, 1.093 + i * 0.04, z], [0.82, 1.16 + i * 0.04, z], [0.94, 1.38, z], [1.02, PERCH.y - 0.08, z + 0.2]],
        radius, i === 1 ? M.oxide : M.rubber, 7, 24);
    }
  });
  bulkhead(iron, facing(at(a + 0.07, WALL - 0.03, 0.75), at(a, -1, 0)), 0.045, 0.9);
  return groups;
}

///////////////
// Under the walkway
///////////////

// The hole in the pit under the walkway (frame 15): a plated floor below the pit's, walled round, with
// the cable runs and hoses that come in under the doors, coiled hose, cases, and long lamps either side.
function hold(iron) {
  const [z0, z1] = [HOLE.z0, HOLE.z1];
  const y = TROUGH;
  const lights = [-1, 1].map((s) => [s * 1.3, -(z0 + 0.35), y + 0.08, s * 1.3, -(z1 - 0.35), y + 0.08, 2.2]);
  iron.metal(FLAT, (c) => {
    const [nx, nz] = [4, 6];
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) {
      const [x, w] = [-HOLE.x + ((2 * HOLE.x) * i) / nx, (2 * HOLE.x) / nx];
      const [q, d] = [-z1 + ((z1 - z0) * j) / nz, (z1 - z0) / nz];
      plate(c, [[x, q], [x + w, q], [x + w, q + d], [x, q + d]], (i + j) % 3 ? M.tread : M.iron, { z: y, bolts: false });
    }
    for (const s of [-1, 1]) for (let j = 0; j < nz; j += 1) {
      const [q, d] = [-z1 + ((z1 - z0) * j) / nz, (z1 - z0) / nz];
      const x = s * HOLE.x;
      c.quad(...(s < 0 ? [[x, q + d, y], [x, q, y], [x, q, PIT], [x, q + d, PIT]] : [[x, q, y], [x, q + d, y], [x, q + d, PIT], [x, q, PIT]]), M.bronze, [0.4, 0.4, 0.8, 0.8]);
    }
    c.quad([HOLE.x, -z0, y], [-HOLE.x, -z0, y], [-HOLE.x, -z0, PIT], [HOLE.x, -z0, PIT], M.bronze, [0.4, 0.4, 0.8, 0.8]);
    c.quad([-HOLE.x, -z1, y], [HOLE.x, -z1, y], [HOLE.x, -z1, PIT + 0.3], [-HOLE.x, -z1, PIT + 0.3], M.bronze, [0.4, 0.4, 0.8, 0.8]);
    // Its lip, rubbed bright where one leans on it.
    for (const s of [-1, 1]) c.plate(...(s < 0 ? [-HOLE.x - 0.05, -HOLE.x + 0.01] : [HOLE.x - 0.01, HOLE.x + 0.05]), -z1, -z0, PIT - 0.02, PIT + 0.012, M.brass, 0.006);
    // The looms, lying along it, thick and thin.
    for (let i = 0; i < 13; i += 1) {
      const x = -1.05 + 2.1 * ((i + 0.6 * hash(i * 3.3)) / 13);
      const r = 0.018 + 0.03 * hash(i * 5.1);
      const m = [M.rubber, M.cloth, M.rubber, M.copper, M.rubber][i % 5];
      c.pipe(Array.from({ length: 7 }, (_, k) => [x + 0.22 * Math.sin(k * 1.3 + i * 2.1) * (k ? 1 : 0.3), -(z0 + 0.1 + (k / 6) * (z1 - z0 - 0.2)), y + r + 0.012 + 0.05 * hash(i * 7 + k)]), r, m, plain ? 5 : 6, plain ? 8 : 14);
    }
    // Coiled hose.
    for (const [x, z, turns] of [[-0.8, 5.0, 4], [0.95, 6.2, 5], [0.55, 4.2, 3]]) c.pipe(Array.from({ length: turns * 12 + 1 }, (_, k) => { const b = (k / 12) * TAU; return [x + (0.22 + 0.012 * Math.sin(k * 0.7)) * Math.cos(b), -z + 0.22 * Math.sin(b), y + 0.06 + (k / 12) * 0.045]; }), 0.024, x > 0 ? M.rubber : M.red, plain ? 4 : 6, turns * (plain ? 10 : 14));
    // Two cases, strapped and cornered.
    for (const [x0, x1, u, v, h, m] of [[-1.35, -0.85, 6.0, 6.7, 0.36, M.wood], [0.9, 1.4, 4.5, 5.0, 0.3, M.red]]) {
      c.plate(x0, x1, -v, -u, y, y + h, m, 0.012, shade(m, 1.5));
      for (const q of [u + 0.1, v - 0.1]) c.plate(x0 - 0.006, x1 + 0.006, -q - 0.02, -q + 0.02, y, y + h + 0.007, M.strap, 0.003, M.strap);
      c.plate(x0 - 0.008, x1 + 0.008, -v - 0.008, -u + 0.008, y + h * 0.66, y + h * 0.7, M.brass, 0.003);
    }
  }, lights);
  for (const [x, u, , , v] of lights) iron.metal(FLAT, (c) => strip(c, x - 0.05, x + 0.05, v, u, y + 0.05, M.white));
  // Hung from under the walkway, in loops.
  iron.metal(FLAT, (c) => {
    for (let i = 0; i < 6; i += 1) {
      const s = i % 2 ? 1 : -1;
      const z = 3.9 + 0.52 * i;
      const top = rampY(z) - 0.28;
      c.pipe([[s * 0.95, -z, top], [s * 0.8, -z - 0.12, top - 0.5 - 0.3 * hash(i)], [s * 0.35, -z - 0.3, top - 0.7 - 0.2 * hash(i * 3)], [-s * 0.3, -z - 0.36, top - 0.35], [-s * 0.6, -z - 0.4, top]], 0.018 + 0.014 * hash(i * 5.5), i % 3 ? M.rubber : M.cloth, plain ? 5 : 8, 20);
    }
  });
  lamp(0.6, PIT + 0.25, 4.6, 0.9);
  lamp(-0.6, PIT + 0.2, 6.3, 0.9);
}

///////////////
// What lies about
///////////////

// The things of someone who lives here, each where it was put down and out of the feet's way: by the rail
// on the platform a tool box with its tray drawn out, a mug, and a mallet hung by its thong; at the
// gallery's end a cushion, a folded rug and books; before the doors a mat worn through where one steps.
function belongings(iron) {
  // The tool box, along the rail.
  iron.metal(sector(1.2, 3.23, 0.003), (c) => {
    c.plate(-0.21, 0.21, -0.085, 0.085, 0, 0.13, M.red, 0.008, shade(M.red, 1.9));
    c.plate(-0.215, 0.215, -0.09, 0.09, 0.128, 0.137, M.black, 0.003, M.steel);
    c.plate(-0.2, 0.2, -0.078, 0.02, 0.137, 0.165, M.red, 0.006, shade(M.red, 1.9));
    c.quad([-0.19, -0.07, 0.1655], [0.19, -0.07, 0.1655], [0.19, 0.012, 0.1655], [-0.19, 0.012, 0.1655], M.deep, 0.5);
    // A spanner, two drivers and a coil of solder in the tray.
    c.pipe([[-0.17, -0.05, 0.172], [-0.02, -0.03, 0.174]], 0.0065, M.steel, 7);
    for (const s of [-1, 1]) c.turned(s < 0 ? -0.17 : -0.02, s < 0 ? -0.05 : -0.03, [[0.016, 0.168, M.steel, 0.8], [0.016, 0.178, M.steel, 1], [0.008, 0.178, M.deep, 0.5], [0, 0.17, M.deep, 0.5]], 10);
    for (const [y, m] of [[-0.012, M.wood], [0.0, M.red]]) { c.pipe([[0.03, y, 0.174], [0.1, y + 0.002, 0.174]], 0.0032, M.steel, 5); c.pipe([[0.1, y + 0.002, 0.175], [0.175, y + 0.004, 0.175]], 0.0085, m, 8); }
    for (let i = 0; i < 4; i += 1) c.pipe(Array.from({ length: 11 }, (_, k) => [0.06 + 0.02 * Math.cos((k / 10) * TAU), -0.05 + 0.02 * Math.sin((k / 10) * TAU), 0.169 + i * 0.004]), 0.0022, M.edge, 4, 12);
    c.pipe([[-0.15, 0.05, 0.135], [-0.15, 0.052, 0.21], [-0.1, 0.053, 0.225], [0.1, 0.053, 0.225], [0.15, 0.052, 0.21], [0.15, 0.05, 0.135]], 0.007, M.steel, 7, 24);
    for (const x of [-0.12, 0.12]) c.plate(x - 0.018, x + 0.018, -0.094, -0.084, 0.09, 0.145, M.brass, 0.003);
  });
  // The mug, by the other section's first post.
  iron.metal(sector(2.03, 3.24, 0.003), (c) => {
    c.turned(0, 0, [[0.036, 0, M.cream, 0.5], [0.041, 0.006, M.cream, 0.8], [0.042, 0.088, M.cream, 1], [0.0405, 0.092, shade(M.cream, 1.2), 1], [0.038, 0.09, M.cream, 0.9], [0.037, 0.06, M.cream, 0.5], [0, 0.06, look('#3A1C0C', 0, 0.85), 0.8]], plain ? 12 : 26);
    c.pipe([[0.04, 0, 0.075], [0.066, 0, 0.07], [0.07, 0, 0.045], [0.058, 0, 0.022], [0.039, 0, 0.02]], 0.0055, M.cream, 7, 14);
    c.turned(0, 0, [[0.0425, 0.066, M.red, 0.9], [0.0426, 0.074, M.red, 1]], plain ? 12 : 26);
  });
  // The mallet, hung by its thong from the lower pipe.
  iron.metal(facing(at(0.72, RAIL.r - 0.045, 0.0), at(0.72, -1, 0)), (c) => {
    c.pipe([[0, 0.56, -0.03], [0.012, 0.52, 0.0], [0.004, 0.455, 0.004], [-0.012, 0.52, 0.0], [0, 0.56, -0.03]], 0.0026, M.strap, 4, 16);
    c.pipe([[0, 0.47, 0], [0, 0.4, 0], [0.002, 0.2, 0]], (u) => 0.0135 - 0.003 * Math.sin(u * Math.PI), M.wood, 9, 8);
    c.pipe([[-0.062, 0.185, 0], [-0.05, 0.185, 0], [0.05, 0.185, 0], [0.062, 0.185, 0]], (u) => 0.036 * (1 - 0.12 * Math.abs(2 * u - 1) ** 6), M.rubber, 16, 10);
    for (const s of [-1, 1]) c.quad(...(s > 0 ? [[0.062, 0.16, 0.022], [0.062, 0.16, -0.022], [0.062, 0.21, -0.022], [0.062, 0.21, 0.022]] : [[-0.062, 0.16, -0.022], [-0.062, 0.16, 0.022], [-0.062, 0.21, 0.022], [-0.062, 0.21, -0.022]]), M.rubber, 0.9);
  });
  // The gallery's end: a corner to read in.
  const nook = GALLERY.end - 0.047;
  iron.metal(sector(nook, 5.35, GALLERY.y + 0.003), (c) => {     // the rug, folded in four, a corner turned back
    for (let i = 0; i < 4; i += 1) c.plate(-0.02 - 0.004 * hash(i), 0.21 - 0.006 * hash(i * 3), -0.27, 0.27, i * 0.022, i * 0.022 + 0.021, look('#5E1E16', 0, 0.1), 0.009, look('#7A3020', 0, 0.1));
    printed(c, 'tartan', -0.012, 0.202, -0.262, 0.262, 0.0885);
  });
  iron.metal(sector(nook, 5.95, GALLERY.y + 0.003), (c) => {     // three books and a pair of spectacles on them
    [['#24443A', 0.034, 0.1], ['#6A3A1C', 0.026, -0.16], ['#2A3454', 0.04, 0.22]].reduce((z, [ink, h, turn], i) => {
      const [s, q] = [Math.sin(turn), Math.cos(turn)];
      const on = ([x, y]) => [0.1 + x * q - y * s, x * s + y * q];
      const shape = (w, l) => [[-w, -l], [w, -l], [w, l], [-w, l]].map(on);
      const m = look(ink, 0, 0.3);
      c.slab(shape(0.07, 0.105), z, z + 0.004, m, 0.001, m);
      c.slab(shape(0.066, 0.1), z + 0.004, z + h - 0.004, M.cream, 0.001, M.cream);
      c.slab(shape(0.07, 0.105), z + h - 0.004, z + h, m, 0.001, shade(m, 1.5));
      if (i === 2) printed(c, 'script2', 0.06, 0.14, -0.04, 0.04, z + h + 0.0008);
      return z + h;
    }, 0);
  });
}

// The mat at the doors: coir, bound with a cord, worn down where one stands. It reads from inside.
const matPicture = () => canvasTex(720, 448, (pen, w, h) => {
  pen.fillStyle = '#4A3420';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i += 1) { pen.fillStyle = ['rgba(120,86,48,0.55)', 'rgba(24,14,8,0.5)', 'rgba(158,120,70,0.4)'][i % 3]; pen.fillRect(hash(i * 1.3) * w, hash(i * 2.7) * h, 2, 5); }
  pen.strokeStyle = 'rgba(22,12,6,0.85)';
  pen.lineWidth = 14;
  pen.strokeRect(24, 24, w - 48, h - 48);
  pen.save();
  pen.globalAlpha = 0.85;
  gallifreyan(pen, w / 2, h / 2, h * 0.34, '#1A0E06', 5);
  pen.restore();
  for (const x of [0.36, 0.64]) {                 // worn to the backing where one stands
    const rub = pen.createRadialGradient(w * x, h * 0.55, 0, w * x, h * 0.55, h * 0.34);
    rub.addColorStop(0, 'rgba(150,118,76,0.55)');
    rub.addColorStop(1, 'rgba(150,118,76,0)');
    pen.fillStyle = rub;
    pen.fillRect(0, 0, w, h);
  }
});
// What the roundels throw on the landing, for wool: it follows the lights knob and turns with the room in flight, as the ironwork does.
function landingLit(material, strength) {
  const key = 'landing-lit ' + strength;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { matWash: air.wash, matShine: air.shine });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', () => '#include <common>\nuniform float matWash, matShine;')
      .replace('#include <lights_fragment_begin>', () => `totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.0, 0.73, 0.47), vec3(0.09, 0.27, 0.23), matWash) * matShine * ${strength.toFixed(2)};\n#include <lights_fragment_begin>`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
function doorMat(room) {
  const pile = heap(room), size = [0.86, 0.54], at = [0, LANDING + 0.001, 6.7], turn = [0, Math.PI, 0];
  const coir = std('#FFFFFF', { flat: false, rough: 1 });
  coir.map = matPicture();
  landingLit(coir, plain ? 1.5 : 1.9);
  woolly(coir, { size, tall: 0.014, cell: 0.0042, bald: 0, plush: 0.55, nap: 0.1, by: 'doormat', wear: 'thin += 0.7 * max(smoothstep(0.15, 0.05, length((rug - vec2(-0.12, -0.03)) * vec2(1.0, 0.6))), smoothstep(0.15, 0.05, length((rug - vec2(0.12, -0.03)) * vec2(1.0, 0.6))));' });
  pile.put(coir, flatPile(...size, 0.0145), at, turn);
  pile.put(landingLit(cordWool(['#3E2A18']), plain ? 1.5 : 1.8), cord(squarePath(0.4355, 0.2755, 0.012), 0.0155, 0.017), at, turn);
  pile.done();
}

///////////////
// The jump seat
///////////////

// Two odd seats salvaged from two old cars, side by side on one swivel: one with a tall back and a
// handhold through its head, one with a low square back. Worn cream vinyl, green only where the console lights it.
const VINYL = look('#D3DAC9', 0.2, 0.5, -4);
const OXBLOOD = look('#43201B', 0.04, 0.34);
const CHROME = look('#A8A7A2', 0.96, 0.9, -3);
const rounded = (v, power = 0.29) => Math.sign(v) * Math.abs(v) ** power;
const wrinkle = (x, z, seed) => 1 + 0.022 * Math.sin(x * 3 + seed * 2.1) * Math.cos(z * 2.4 + seed);

// A cushion: a rounded box w by h by d, a sphere pushed out toward its box, soft at every edge.
function cushion(w, h, d, sag = 0, seed = 0, segs = [16, 10]) {
  const geometry = new THREE.SphereGeometry(1, ...segs).rotateZ(Math.PI / 2);   // its poles on the pad's ends, so no seam gathers to a point on its face (19, 22, 26)
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = rounded(p.getX(i));
    const y = rounded(p.getY(i));
    const z = rounded(p.getZ(i));
    // A little sunk in the middle of its face where it is sat on, its sides near true.
    const dent = sag * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z) * (y > 0 ? 1 : 0.3);
    const slump = wrinkle(x, z, seed);
    p.setXYZ(i, (x * w * slump) / 2, (y * h) / 2 - dent * h, (z * d * slump) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Carry the cover in a continuous loop from the outside of the pad,
// over the front, through the handhold and back round the rear face.
// Each row gives half width, half height, rise, depth and corner shape.
function headrest(c, vinyl, across = 1, tall = 1) {
  const front = [
    [0.232, 0.128, 0, 0, 0.43],
    [0.228, 0.124, 0, 0.031, 0.43],
    [0.216, 0.112, 0, 0.053, 0.45],
    [0.196, 0.09, 0.009, 0.058, 0.58],
    [0.174, 0.059, 0.017, 0.048, 0.75],
    [0.159, 0.043, 0.018, 0.028, 0.83],
    [0.154, 0.039, 0.018, 0, 0.88],
  ];
  const profile = [...front, ...front.slice(1, -1).reverse().map(([w, h, y, z, e]) => [w, h, y, -z * 0.83, e])];
  const n = plain ? 20 : 40;
  const rings = profile.map(([w0, h0, y, z, e]) => Array.from({ length: n }, (_, i) => {
    const [w, h] = [w0 * across, h0 * tall];
    const t = i * TAU / n;
    const up = rounded(Math.sin(t), e);
    return new THREE.Vector3(w * rounded(Math.cos(t), e) * (1 - 0.08 * up), y + h * up, z);
  }));
  const ids = rings.map((row, j) => row.map((v, i) => {
    const around = row[(i + 1) % n].clone().sub(row[(i + n - 1) % n]);
    const over = rings[(j + 1) % rings.length][i].clone().sub(rings[(j + rings.length - 1) % rings.length][i]);
    const normal = around.cross(over).normalize();
    const light = j === 6 ? 0.24 : Math.abs(j - 6) === 1 ? 0.61 : 1;
    return c.vertex(v.toArray(), normal.toArray(), [v.x + v.z, v.y + v.z], vinyl, light);
  }));
  ids.forEach((row, j) => {
    const next = ids[(j + 1) % ids.length];
    for (let i = 0; i < n; i += 1) {
      const k = (i + 1) % n;
      c.tri(row[i], row[k], next[i]);
      c.tri(row[k], next[k], next[i]);
    }
  });
  const welt = rings[0].map((v) => v.toArray());
  c.pipe([...welt, welt[0]], 0.004, shade(vinyl, 0.68), 5, n);
}

function jumpSeat(room) {
  const seat = new THREE.Group();
  seat.position.set(BENCH[0], 0, BENCH[1]);
  // Swivel slightly out from the helm, still over the same pair of floor stops.
  seat.rotation.y = Math.atan2(HELM[0] - BENCH[0], HELM[1] - BENCH[1]) + 0.32;
  room.add(seat);
  const iron = yard(seat, 'tardis-seat', { keep: true });
  const cover = (frame, build) => iron.metal(frame, build);
  const lay = (geometry, m, frame, off = 0) => cover(frame, (c) => {
    const { position: p, normal: n } = geometry.attributes;
    const ids = Array.from({ length: p.count }, (_, i) => c.vertex([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [p.getX(i) + p.getY(i) * 0.7 + off, p.getZ(i) + p.getY(i) * 0.7], m, 0.98));
    for (let i = 0; i < geometry.index.count; i += 3) c.tri(...[0, 1, 2].map((e) => ids[geometry.index.getX(i + e)]));
  });
  const fine = plain ? [16, 10] : [32, 20];
  // Each: which side of the middle its pad lies, how wide, and its colour.
  for (const { s, x, wide, vinyl } of [{ s: -1, x: -0.236, wide: 0.436, vinyl: VINYL }, { s: 1, x: 0.219, wide: 0.462, vinyl: { ...VINYL, ink: look('#D2D0B4', 0, 0).ink } }]) {
    const squab = new THREE.Matrix4().makeRotationX(-0.055).setPosition(x, 0.585 + 0.004 * s, 0.03 - 0.008 * s);
    const deep = 0.49 + 0.012 * s;
    lay(cushion(wide, 0.094, deep, 0.2, s, fine), vinyl, squab, s);
    cover(squab, (c) => {
      const hem = Array.from({ length: 33 }, (_, i) => {
        const a = TAU * i / 32;
        const u = rounded(Math.cos(a));
        const v = rounded(Math.sin(a));
        const slump = wrinkle(u, v, s);
        return [(wide / 2) * u * slump, 0, (deep / 2) * v * slump];
      });
      c.pipe(hem, 0.005, shade(vinyl, 0.45), 5, 56);
    });
    const back = (y, tip = 0) => new THREE.Matrix4().makeRotationX(-0.25 - tip).setPosition(x, y, -0.175 - (y - 0.6) * 0.255);
    if (s < 0) {
      lay(cushion(wide * 0.95, 0.2, 0.112, 0, 2 + s, fine), vinyl, back(0.712), 0.6);
      cover(back(0.925), (c) => headrest(c, vinyl, 0.89, 1.12));
    } else lay(cushion(wide, 0.226, 0.118, 0, 2 + s, fine), vinyl, back(0.735, 0.05), 1.4);
    // Two short metal stays behind each back. Leave the slot clear on both faces.
    iron.metal(back(0.711), (c) => {
      for (const u of [-0.155, 0.155]) {
        c.pipe([[u, -0.195, -0.014], [u, -0.14, -0.071], ...(s < 0 ? [[u, 0.12, -0.071], [u, 0.18, -0.018]] : [[u, 0.05, -0.071], [u, 0.08, -0.05]])], 0.013, CHROME, 8, 14);
        c.pipe([[u, -0.08, -0.071], [u, 0.04, -0.071]], 0.018, BLACK_IRON, 9);
      }
    });
  }
  // A slim telescoping ram, dark seals and a pressed steel pan.
  iron.metal(FLAT, (c) => {
    c.turned(0, 0, [
      [0.25, 0.002, BLACK_IRON], [0.25, 0.015, BLACK_IRON], [0.239, 0.023, RUBBED],
      [0.096, 0.028, BLACK_IRON], [0.055, 0.055, RUBBED], [0.046, 0.09, CHROME],
      [0.046, 0.18, CHROME], [0.05, 0.184, BLACK_IRON], [0.05, 0.205, BLACK_IRON],
      [0.035, 0.21, CHROME], [0.035, 0.345, CHROME], [0.041, 0.348, BLACK_IRON],
      [0.041, 0.37, BLACK_IRON], [0.075, 0.389, CHROME], [0.155, 0.404, CHROME],
      [0.155, 0.421, BLACK_IRON],
    ], plain ? 16 : 36);
  }, [[0.033, -0.021, 0.205, 0.033, -0.021, 0.36, -1.65], [-0.03, -0.044, 0.1, -0.03, -0.044, 0.2, -0.23]]);
  iron.metal(FLAT, (c) => {
    for (let k = 0; k < 6; k += 1) c.bolt(Math.cos(k * TAU / 6) * 0.209, Math.sin(k * TAU / 6) * 0.209, 0.024, 0.011, M.nickel);
    c.pipe([[0.1, -0.06, 0.405], [0.36, -0.14, 0.41], [0.4, -0.155, 0.43]], 0.009, CHROME, 7, 8);
    ball(c, 0.405, -0.157, 0.438, 0.02, M.black, 12);
    c.plate(-0.22, 0.22, -0.17, 0.17, 0.419, 0.455, BLACK_IRON, 0.01, RUBBED);
    c.plate(-0.43, 0.43, -0.2, 0.21, 0.448, 0.536, OXBLOOD, 0.014, shade(OXBLOOD, 1.25));
    soffit(c, [[-0.43, -0.2], [0.43, -0.2], [0.43, 0.21], [-0.43, 0.21]], 0.448, 0, BLACK_IRON);
    // A single bent chrome footrest, clamped to the lower sleeve.
    const rest = [[-0.03, 0, 0.127], [-0.28, -0.17, 0.13], [-0.32, -0.4, 0.148], [-0.23, -0.46, 0.162], [0.23, -0.46, 0.162], [0.32, -0.4, 0.148], [0.28, -0.17, 0.13], [0.03, 0, 0.127]];
    c.pipe(rest, 0.017, CHROME, plain ? 7 : 11, plain ? 18 : 36);
    c.plate(-0.23, 0.23, -0.489, -0.411, 0.141, 0.183, M.nickel, 0.005, CHROME);
    for (let k = -7; k <= 7; k += 1) {
      const x = k * 0.029;
      c.plate(x - 0.005, x + 0.005, -0.486, -0.416, 0.18, 0.19, BLACK_IRON, 0.002, RUBBED);
    }
  }, [[-0.32, -0.48, 0.21, 0.32, -0.48, 0.21, -0.75]]);
  iron.done();
}

///////////////
// The floors
///////////////

// Build into the console room's zone. Returns what idle moves: the green pool, and what lies under the
// pit's gratings.
export function build({ zones, mats }) {
  const room = zones.console;
  dark();
  prints([
    ['box0', 256, 82, enamel('#D8C690', '#2A1A0C', ['HADS', 'DO NOT DISCONNECT'], 3)],
    ['box1', 256, 82, enamel('#24483E', '#E8DCB0', ['MERCURY', 'FLUID LINK K7'], 4)],
    ['box2', 256, 82, enamel('#D8C690', '#7A2014', ['TOP UP AT CARDIFF'], 5)],
    ['box3', 256, 82, enamel('#2A2622', '#E0B060', ['RELATIVE DIMENSIONS', '1 : 1'], 6)],
    ['dial', 128, 128, dial],
    ['phone', 256, 82, enamel('#D8C690', '#2A1A0C', ['EXTERIOR TELEPHONE', 'NOT CONNECTED'], 7)],
    ['script1', 128, 128, scripted(3)],
    ['script2', 128, 128, (pen, w, h) => { pen.fillStyle = '#2A3454'; pen.fillRect(0, 0, w, h); gallifreyan(pen, w / 2, h / 2, h * 0.42, '#D8B45A', 8); }],
    ['tartan', 256, 512, tartan],
  ]);
  const iron = yard(room, 'tardis-deck', { keep: true });
  const below = new THREE.Group();
  below.name = 'tardis-bilge';
  room.add(below);
  const bilge = yard(below, 'tardis-bilge', { keep: true });
  const pool = platform(room, iron);
  pit(iron, bilge);
  edges(iron);
  roots(iron);
  walkway(iron);
  backSteps(iron);
  platformRails(iron);
  stairAndGallery(iron);
  ladder(room, iron);
  hold(iron);
  looseCable(iron);
  belongings(iron);
  doorMat(room);
  iron.done({ bone: dressed().coral });
  bilge.done();
  jumpSeat(room);
  // Light from under the platform and the walkway on what the room's own lamps light.
  const white = new THREE.PointLight('#FFF5FA', 3.2, 8.5, 1.2);
  white.position.set(0, -0.3, 0);
  room.add(white);
  const amber = new THREE.PointLight('#FFA860', 2.2, 5.5, 1.3);
  amber.position.set(0, PIT + 0.2, 7.0);
  room.add(amber);
  return { pool, bilge: below, white: { light: white, base: white.intensity }, away: 0, shine: 1, wash: 0, last: null };
}

///////////////
// The controls
///////////////

// The ladder, up from the pit to the landing at the stair's foot and down again: climbed, not walked.
export const controls = [
  {
    id: 'ladder-up',
    part: 'tardis-ladder-foot',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: up to the stair',
    to: { at: ladderAt(LADDER.head, PERCH.y), from: ladderAt(LADDER.wall - 0.4, PIT), facing: LADDER.a, seconds: 3.6, how: 'climb', turn: true },
  },
  {
    id: 'ladder-down',
    part: 'tardis-ladder-head',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: down to the pit',
    to: { at: ladderAt(LADDER.foot, PIT), from: ladderAt(LADDER.wall - 0.4, PERCH.y), facing: LADDER.a, seconds: 3.6, how: 'climb', turn: true },
  },
];

///////////////
// Idle
///////////////

const LEVELS = [1, 0.35, 1.7];                      // the console's lights knob: normal, dim, bright
const EYE = 1.7;

// How teal the room is, as the walls take it (room.js): through the take-off, the vortex and orbit, and
// dying away as it lands home.
const teal = ({ phase = 'docked', outside, flight = 0 }) => (['lift', 'vortex', 'orbit', 'jump', 'drop'].includes(phase) ? 1 : phase === 'land' ? (outside === 'orbit' ? 1 : flight) : 0);

// The green under the console: in orbit it swells with the rotor's beat, the pump fills it, and it
// flashes as the pump vents. The light on the ironwork follows the lights knob, turns with the room in
// flight and flickers as the ship lifts and lands.
export function idle(t, parts, drive = {}, all = {}) {
  if (!parts?.pool) return;
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  const desk = all?.console ?? {};
  const phase = drive.phase ?? 'docked';
  parts.away += ((phase === 'orbit' ? 1 : 0) - parts.away) * Math.min(1, dt * 0.8);
  parts.shine += ((LEVELS[desk.level ?? 0] ?? 1) - parts.shine) * Math.min(1, dt * 3);
  parts.wash += (teal(drive) - parts.wash) * Math.min(1, dt * 2.2);
  const beat = 0.5 + 0.5 * Math.sin(desk.beat ?? t);
  const vented = t - (desk.vented ?? -9);
  const burst = vented >= 0 && vented < 1.5 ? (1 - vented / 1.5) ** 2 : 0;
  parts.pool.opacity = Math.min(0.85, 0.22 + 0.45 * parts.away * beat + 0.13 * (desk.pressure ?? 0) + 0.9 * burst) * Math.min(1.2, parts.shine);
  const flight = drive.flight ?? 0;
  const flicker = phase === 'lift' || phase === 'land' ? 1 - 0.3 * flight * Math.round(hash(Math.floor(t * 6))) : 1;
  const level = parts.shine * flicker * (drive.cloister ? 0.7 : 1);
  parts.white.light.intensity = parts.white.base * level;
  air.time.value = t;
  air.wash.value = parts.wash;
  air.shine.value = level;
  air.beat.value = beat;
  const feet = drive.feet;
  parts.bilge.visible = !feet || feet.y + EYE > PIT;
}
