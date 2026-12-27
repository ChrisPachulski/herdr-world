// The boarding tube from inside: the fixed housing at the head of the gantry and the arm run out
// of it over the ball. Berth equipment with dark grey walls in bands of moulded panels over a dark
// kick plate, columns of stacked white light bars, round red lamps in black square housings at head
// height, ribbed frames every half metre or so, a plain dark ceiling, black floor grating. At the after end the
// doorway onto the platform and the inside of the sliding door, with its control panel beside it;
// where the arm leaves the housing a heavy collar; along each side of the arm a slit viewport of
// dark glass at eye height, the hangar and the top of the wing beyond it. At the forward end the
// round hole in the floor over the hatch, its rim and the seal skirt down to the hatch collar, a
// grab rail along each wall beside it, the head of the ladder rising out of the hole on its forward
// side, and a caged red lamp over it; on the closed end wall the seal's control panel, its stencil
// and a run of conduit. Worked from here: the ladder down into the cockpit, offered only to the
// owner standing in the tube.
//
// It also runs the way in on the hull as the doors open (doors: the arm, its seal, the door and
// the hatch lid, and the door's inside here), and lights the doorway from outside while boarding
// (cockpit: the spill of the tube's light on the platform and the lamp over the door).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones.tube and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
//   doors(ajar, parts, room)        the way in, as the doors open (tie.js calls it)
//   cockpit(g, m, parts)   what it adds round the hull outside while boarding
//
// Everything here is in the hull's own coordinates (plan.js): the room is the hull at scale 1.
import { THREE, std, basic, glow, sign, canvasTex, text } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { doors as hullDoors } from './gantry.js';
import { surfaces, lit, batch, lampRow, hash, PAL, FACE } from './kit.js';
import { TUBE, DECK, LIP, HATCH, ARM, HOUSING, DOOR, TIMING, LANDING, LADDER_APPROACH, PILOT } from './plan.js';

export const AREAS = [TUBE];
export const DOORWAYS = [];

const TAU = Math.PI * 2;

///////////////
// Measures
///////////////

const HW = HOUSING.inner[0] / 2;                    // the housing's half width inside
const HH = HOUSING.inner[1];                        // its height inside
const AW = ARM.inner[0] / 2;                        // the arm's half width inside
const AH = ARM.inner[1];                            // its height inside
const BACK = DOOR.z;                                // the doorway's plane, the housing's after end
const SILL = DOOR.z + DOOR.slot + 0.02;             // where the grating starts, past the door's slot
const JOIN = HOUSING.z1;                            // where the arm leaves the housing
const NOSE = ARM.out[1] - 0.04;                     // the inside of the arm's closed forward end
// The hole in the arm's floor over the hatch, as the plan cuts it.
const HOLE = TUBE.shapes.find((s) => s.holes)?.holes[0].r ?? 0.5;
const LEAF = DOOR.z + DOOR.slot / 2 + 0.03;         // the inside face of the door's leaf
const KICK = 0.15;                                  // the kick plate along the foot of each wall
// The slits' opening in the arm's walls, and how deep the pane is set back.
const SLIT = { y0: ARM.slit.y - ARM.slit.high / 2, y1: ARM.slit.y + ARM.slit.high / 2, z0: ARM.slit.z0, z1: ARM.slit.z1, deep: 0.05 };
// The ladder head's rails, over the hole's forward edge: across, along, their tops, the hoops' radius.
const LADDER = { x: 0.2, z: 0.38, top: DECK + 0.9, hoop: 0.1, r: 0.022 };
// Where the ribs stand along the housing and the arm.
const RIBS = {
  housing: [BACK + 0.13, -3.45, -2.90, -2.35, JOIN - 0.1],
  arm: [JOIN + 0.08, SLIT.z0, (ARM.out[0] + ARM.out[1]) / 2, SLIT.z1, NOSE - 0.04],
};
// The columns of light bars on the walls, each [z, the sides it stands on], between the ribs and
// clear of the door's and the seal's panels; their widths in the housing and the arm, and their
// foot and head over the floor. In the arm one column each side, aft of the slits.
const BARS = { housing: [[-3.18, [-1, 1]], [-2.08, [-1]]], arm: [[-1.47, [-1, 1]]], wide: [0.26, 0.17], foot: 0.32, head: 1.92 };
// The round red wall lamps in their black square housings, at head height, either side.
const WALL_LAMPS = { at: [-3.68, -2.62], y: 1.78, box: 0.17, lens: 0.055 };
// The panels the walls and the ceiling are lined with: their faces are on the walls' own planes and
// the seams between them this deep; how far a panel stops short of a rib's middle; its edges' round.
const PANEL = { deep: 0.012, rib: 0.052, seam: 0.003, round: 0.007 };
// The floor grating's bars: how far apart, how wide and how deep, those across the tube and along it.
const GRATE = { pitch: 0.06, wide: 0.026, along: 0.12, thin: 0.018, deep: 0.014 };
// The louvred vents low on the walls: [side, z, half width there], their middle over the floor and size.
const VENTS = { at: [-1, 1].flatMap((side) => [[side, -3.66, HW], [side, -2.625, HW], [side, -0.9, AW], [side, -0.1, AW]]).concat([[1, -2.08, HW]]), y: 0.36, wide: 0.22, high: 0.15 };
// The tube's two lights: the cold white of the light-bar columns, and the red lamp over the hatch.
const STRIP = { white: 2.6, reach: 6.0, decay: 1.6, z: -2.4, y: 1.4 };
const RED = { power: 1.7, reach: 3.2, decay: 1.5, z: 0.06 };

///////////////
// Drawings
///////////////

// What a slit shows, dimly through its dark glass, from the arm's side: the hangar's far wall and
// its lamps over the top edge of the wing below, its dark solar panels between their frames.
function slitView(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#1A1E24');
  sky.addColorStop(1, '#2E343C');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h * 0.62);
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = '#3A4048';
    pen.fillRect(w * (k / 9), h * 0.06, 3, h * 0.56);
    pen.fillStyle = k % 3 ? '#C8D4E2' : '#FFE8C0';
    pen.fillRect(w * (k / 9) + w * 0.04, h * 0.12, w * 0.03, h * 0.04);
  }
  pen.fillStyle = '#0E1216';
  pen.fillRect(0, h * 0.62, w, h * 0.38);
  pen.fillStyle = '#4A525B';
  pen.fillRect(0, h * 0.6, w, h * 0.05);
  for (let k = 0; k < 14; k += 1) {
    pen.fillStyle = '#262D35';
    pen.fillRect(w * (k / 14), h * 0.65, 2, h * 0.35);
  }
  pen.fillStyle = '#262D35';
  pen.fillRect(0, h * 0.82, w, 2);
}

// The stencil over the seal's panel on the forward end wall: a hazard band and its lettering.
function sealStencil(pen, w, h) {
  pen.fillStyle = '#1C2025';
  pen.fillRect(0, 0, w, h);
  const band = h * 0.3;
  for (let x = -h; x < w + h; x += band * 1.6) {
    pen.fillStyle = '#C89A1E';
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + band * 0.8, h);
    pen.lineTo(x + band * 0.8 + band, h - band);
    pen.lineTo(x + band, h - band);
    pen.fill();
  }
  text(pen, 'HATCH SEAL  -  PRESSURE', w / 2, h * 0.36, { font: `600 ${Math.round(h * 0.26)}px ${FACE}`, color: '#B8C0C8', track: '3px', align: 'center' });
}

// The glow across one light bar: white along its middle, falling off as its glass turns away.
function barGlow(pen, w, h) {
  const across = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, color] of [[0, '#7F899C'], [0.22, '#D5DBE8'], [0.5, '#FFFFFF'], [0.78, '#D5DBE8'], [1, '#7F899C']]) across.addColorStop(at, color);
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
}

// The glow of a domed lamp, from the middle of its glass (the top) out to its rim.
function lensGlow(pen, w, h) {
  const out = pen.createLinearGradient(0, 0, 0, h / 2);
  for (const [at, color] of [[0, '#FFFFFF'], [0.45, '#E4E4E4'], [1, '#6E6E6E']]) out.addColorStop(at, color);
  pen.fillStyle = out;
  pen.fillRect(0, 0, w, h);
}

// The door's control panel: a call button lit green or red, a row of small status lamps and a
// keyed slot, in a dark bezel.
function doorPanel(pen, w, h) {
  pen.fillStyle = '#15191D';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C3238';
  pen.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.9);
  pen.fillStyle = '#0A0D10';
  pen.fillRect(w * 0.16, h * 0.1, w * 0.68, h * 0.3);
  lampRow(pen, w * 0.2, h * 0.14, 4, 3, w * 0.1, w * 0.06, (r, c) => {
    const v = hash(r * 5 + c + 3);
    return v > 0.65 ? PAL.red : v > 0.35 ? PAL.white : null;
  });
  pen.fillStyle = '#7A1E18';
  pen.fillRect(w * 0.3, h * 0.5, w * 0.4, h * 0.14);
  pen.fillStyle = PAL.red;
  pen.fillRect(w * 0.34, h * 0.52, w * 0.32, h * 0.1);
  pen.fillStyle = '#0A0D10';
  pen.fillRect(w * 0.44, h * 0.74, w * 0.12, h * 0.12);
}

// The seal's status panel by the hatch: two banks of lamps over a strip of level bars.
function sealPanel(pen, w, h) {
  pen.fillStyle = '#15191D';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C3238';
  pen.fillRect(w * 0.05, h * 0.06, w * 0.9, h * 0.88);
  pen.fillStyle = '#0A0D10';
  pen.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.36);
  lampRow(pen, w * 0.14, h * 0.17, 7, 3, w * 0.07, w * 0.04, (r, c) => {
    const v = hash(r * 11 + c * 3 + 17);
    return v > 0.7 ? PAL.red : v > 0.4 ? PAL.white : null;
  });
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = '#0A0D10';
    pen.fillRect(w * 0.12, h * (0.56 + k * 0.07), w * 0.76, h * 0.045);
    pen.fillStyle = k === 4 ? PAL.red : '#D8DCE2';
    pen.fillRect(w * 0.12, h * (0.56 + k * 0.07), w * 0.76 * (0.3 + 0.6 * hash(k + 40)), h * 0.045);
  }
}

///////////////
// Faces
///////////////

// A flat face with corners a, b, c, d, going round counter-clockwise as seen from the side it
// faces, with uv from `uvOf(point)`.
function quad(kit, material, a, b, c, d, uvOf) {
  const g = new THREE.BufferGeometry();
  const at = [a, b, c, a, c, d];
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(uvOf), 2));
  g.computeVertexNormals();
  kit.add(g, material);
}

const wallUV = ([, y, z]) => [z / 0.5, (y - DECK) / HH];
const flatUV = ([x, , z]) => [x, z];

// A side wall at x = side * across, facing the tube's middle, from z0 to z1 and y0 to y1.
function wall(kit, material, side, across, z0, z1, y0, y1, uvOf = wallUV) {
  const x = side * across;
  const [l, r] = side > 0 ? [z0, z1] : [z1, z0];
  quad(kit, material, [x, y0, l], [x, y0, r], [x, y1, r], [x, y1, l], uvOf);
}

// A face across the tube at z, from x0 to x1 and y0 to y1, facing aft (-1) or forward (+1).
function across(kit, material, facing, z, x0, x1, y0, y1) {
  const [l, r] = facing > 0 ? [x0, x1] : [x1, x0];
  quad(kit, material, [l, y0, z], [r, y0, z], [r, y1, z], [l, y1, z], ([x, y]) => [x / 0.5, (y - DECK) / HH]);
}

// A level face at y from x0 to x1 and z0 to z1, facing up (+1) or down (-1).
function level(kit, material, facing, y, x0, x1, z0, z1, uvOf = flatUV) {
  if (facing > 0) quad(kit, material, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], uvOf);
  else quad(kit, material, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], uvOf);
}

// A moulded panel with rounded edges, its face at `face` along `axis` (0 x, 1 y, 2 z) and turned
// toward `facing`, over the spans [from, to] of the other two axes in their order. Only the
// face and the turn of its edges are drawn: the rest is behind the seams.
function slab(kit, material, axis, facing, face, one, two) {
  const thick = 0.03;
  const size = [];
  const mid = [];
  const spans = [one, two];
  for (let k = 0; k < 3; k += 1) {
    const [from, to] = k === axis ? [face - facing * thick, face] : spans.shift();
    size.push(Math.abs(to - from) - (k === axis ? 0 : 2 * PANEL.seam));
    mid.push((from + to) / 2);
  }
  const whole = roundedBox(...size, PANEL.round);
  const [at, normals] = [whole.attributes.position.array, whole.attributes.normal.array];
  const kept = [];
  for (let i = 0; i < at.length; i += 9) if ([0, 3, 6].some((k) => at[i + k + axis] * facing > thick / 2 - PANEL.round + 1e-5)) kept.push(i);
  const g = new THREE.BufferGeometry();
  for (const [name, from] of [['position', at], ['normal', normals]]) g.setAttribute(name, new THREE.Float32BufferAttribute(kept.flatMap((i) => [...from.slice(i, i + 9)]), 3));
  kit.add(g, material, ...mid);
}

// The bays between ribs at `ribs` from `from` to `to`, each [its start, its end], clear of the ribs.
function bays(ribs, from, to) {
  const ends = [from, ...ribs.flatMap((z) => [z - PANEL.rib, z + PANEL.rib]), to];
  return ends.flatMap((z, i) => (i % 2 === 0 && ends[i + 1] - z > 0.03 ? [[z, ends[i + 1]]] : []));
}

// The rows between the heights `ys` over the floor.
const rows = (...ys) => ys.slice(1).map((y, i) => [DECK + ys[i], DECK + y]);

// A panel's bezel on a side wall or the end wall: four bars round w by h, standing `proud` of it.
function bezel(kit, material, [x, y, z], w, h, facing, proud = 0.02) {
  const flat = facing === 'z';
  const size = (wide, high) => (flat ? [wide, high, proud] : [proud, high, wide]);
  const thick = 0.018;
  for (const s of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(...size(w + 2 * thick, thick)), material, x, y + (s * (h + thick)) / 2, z);
    const off = (s * (w + thick)) / 2;
    kit.add(new THREE.BoxGeometry(...size(thick, h)), material, x + (flat ? off : 0), y, z + (flat ? 0 : off));
  }
}

///////////////
// The tube
///////////////

// The arm's floor round the hole over the hatch: one piece aft of the hole and one forward of it,
// each running to the hole's edge, which meets the walls either side.
function armFloor(kit, material, y) {
  const n = 24;
  const [side, end] = [AW + PANEL.deep, NOSE + PANEL.deep];
  const aft = new THREE.Shape();
  aft.moveTo(side, -JOIN);
  aft.lineTo(-side, -JOIN);
  for (let k = 0; k <= n; k += 1) {
    const a = Math.PI - (k * Math.PI) / n;
    aft.lineTo(HOLE * Math.cos(a), HOLE * Math.sin(a));
  }
  const fore = new THREE.Shape();
  fore.moveTo(-side, -end);
  fore.lineTo(side, -end);
  for (let k = 0; k <= n; k += 1) {
    const a = -(k * Math.PI) / n;
    fore.lineTo(HOLE * Math.cos(a), HOLE * Math.sin(a));
  }
  for (const shape of [aft, fore]) kit.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), material, 0, y, 0);
}

// The floor grating from z0 to z1 between walls `half` out: bars across the tube over bars along it,
// their tops at the floor, over the dark under them, and cut short where the hole over the hatch is.
function grating(kit, material, half, z0, z1) {
  const { pitch, wide, along, thin, deep } = GRATE;
  const hole = HOLE - 0.02;
  const cross = Math.round((z1 - z0) / pitch);
  for (let k = 0; k < cross; k += 1) {
    const z = z0 + ((k + 0.5) * (z1 - z0)) / cross;
    const near = Math.abs(z) < hole ? Math.sqrt(hole * hole - z * z) : 0;
    if (half - near < 0.02) continue;
    if (!near) kit.add(new THREE.BoxGeometry(2 * half, deep, wide), material, 0, DECK - deep / 2, z);
    else for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(half - near, deep, wide), material, (side * (half + near)) / 2, DECK - deep / 2, z);
  }
  for (let x = -Math.floor(half / along) * along; x < half; x += along) {
    const near = z1 > 0 && Math.abs(x) < hole ? Math.sqrt(hole * hole - x * x) : 0;
    for (const [a, b] of near ? [[z0, -near], [near, z1]] : [[z0, z1]]) kit.add(new THREE.BoxGeometry(thin, deep, b - a), material, x, DECK - deep / 2 - 0.002, (a + b) / 2);
  }
}

// The vents: a dark opening in a rounded rim, with louvres across it.
function vents(kit, dark, rim) {
  const { y, wide, high } = VENTS;
  for (const [side, z, half] of VENTS.at) {
    slab(kit, dark, 0, -side, side * (half - 0.003), [DECK + y - high / 2, DECK + y + high / 2], [z - wide / 2, z + wide / 2]);
    bezel(kit, rim, [side * (half - 0.004), DECK + y, z], wide - 0.01, high - 0.01, 'x', 0.02);
    for (let k = 0; k < 4; k += 1) kit.add(new THREE.BoxGeometry(0.008, 0.02, wide - 0.012), rim, side * (half - 0.007), DECK + y + (k - 1.5) * 0.034, z, 0, 0, side * 0.6);
  }
}

// The ceiling `tall` over the floor from z0 to z1: in each bay a wide plate and a narrow one either side.
function ceiling(kit, material, behind, half, tall, z0, z1, spans) {
  level(kit, behind, -1, DECK + tall + PANEL.deep, -half - PANEL.deep, half + PANEL.deep, z0, z1 + PANEL.deep);
  const edge = half * 0.64;
  for (const bay of spans) for (const across of [[-half, -edge], [-edge, edge], [edge, half]]) slab(kit, material, 1, -1, DECK + tall, across, bay);
}

// One rib: a post up each wall, a beam over, gussets in the upper corners and a floor plate.
function rib(kit, material, z, half, tall, floor = true) {
  for (const side of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(0.05, tall, 0.08), material, side * (half - 0.025), DECK + tall / 2, z);
    kit.bar([side * (half - 0.03), DECK + tall - 0.17, z], [side * (half - 0.17), DECK + tall - 0.03, z], 0.04, 0.07, material, 0.02);
  }
  kit.add(new THREE.BoxGeometry(half * 2, 0.06, 0.08), material, 0, DECK + tall - 0.03, z);
  if (floor) kit.add(new THREE.BoxGeometry(half * 2, 0.014, 0.08), material, 0, DECK + 0.007, z);
}

// One light bar, long up y and its glass turned toward `facing` along x: half a rod with round ends,
// its uv running across it.
function lightBar(r, long, facing) {
  const rod = new THREE.CapsuleGeometry(r, long - 2 * r, 3, 10).toNonIndexed();
  const at = rod.attributes.position.array;
  const kept = [];
  const uv = [];
  for (let i = 0; i < at.length; i += 9) {
    if (![0, 3, 6].some((k) => at[i + k] * facing > 1e-5)) continue;
    kept.push(...at.slice(i, i + 9));
    for (const k of [2, 5, 8]) uv.push(0.5 + at[i + k] / (2.02 * r), 0.5);
  }
  const bar = new THREE.BufferGeometry();
  bar.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  bar.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bar.computeVertexNormals();
  return bar;
}

// The columns of white light bars standing on both walls (31): each three rounded bars in four
// tiers, set in a tray with a dark frame proud of the wall. `half` is the tube's half width there.
function wallBars(kit, glowing, frame, tray, columns, wide, half) {
  const tall = BARS.head - BARS.foot;
  const mid = DECK + (BARS.foot + BARS.head) / 2;
  const [cell, tier] = [(wide * 0.76) / 3, (tall * 0.92) / 4];
  for (const [z, sides] of columns) {
    for (const side of sides) {
      const x = side * (half - 0.02);
      slab(kit, tray, 0, -side, side * (half - 0.012), [mid - tall / 2, mid + tall / 2], [z - wide / 2, z + wide / 2]);
      for (const s of [-1, 1]) {
        kit.add(new THREE.BoxGeometry(0.03, tall + 0.06, 0.03), frame, x + side * 0.005, mid, z + s * (wide / 2 + 0.015));
        kit.add(new THREE.BoxGeometry(0.028, 0.03, wide + 0.02), frame, x + side * 0.005, mid + s * (tall / 2 + 0.015), z);
      }
      for (let k = 0; k < 4; k += 1) {
        for (const c of [-1, 0, 1]) kit.add(lightBar(cell * 0.21, tier * 0.78, -side), glowing, side * (half - 0.015), mid + (k - 1.5) * tier, z + c * cell);
      }
    }
  }
}

// The round red lamps in black square housings, one each side at head height (31): a domed glass
// in a round rim.
function wallLamps(kit, box, lens, ring) {
  const { y, box: size, lens: r } = WALL_LAMPS;
  for (const side of [-1, 1]) {
    for (const z of WALL_LAMPS.at) {
      const x = side * (HW - 0.02);
      kit.add(new THREE.BoxGeometry(0.04, size, size), box, x, DECK + y, z);
      kit.add(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.02, 16).rotateZ(Math.PI / 2), ring, x - side * 0.025, DECK + y, z);
      kit.add(new THREE.TorusGeometry(r + 0.005, 0.007, 8, 20).rotateY(Math.PI / 2), ring, x - side * 0.035, DECK + y, z);
      kit.add(new THREE.SphereGeometry(r, 32, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.4, 1).rotateZ((side * Math.PI) / 2), lens, x - side * 0.034, DECK + y, z);
    }
  }
}

// The slit viewports, one along each side of the arm at eye height: a pane set back in the wall,
// the reveal round it, and a steel frame on the wall's face. The panes are dark glass that catches
// the tube's light with a still picture of the hangar dim behind it, not windows (userData.outside): a live window draws the whole hangar again each
// frame it is in view, and looking at a slit that took the tube from 186 to 225 frames a second
// down to 14 to 41, against the Falcon's corridor at 114 to 134 in the same rig (2026-11-18), as
// plan.js (ARM) found before.
function slits(zone, kit, s, trim) {
  const panes = [];
  const long = SLIT.z1 - SLIT.z0;
  const mid = (SLIT.z0 + SLIT.z1) / 2;
  const dark = std('#0B1118', { rough: 0.12, metal: 0.7, emissive: '#FFFFFF', ei: 0.9 });
  dark.emissiveMap = canvasTex(1024, 128, slitView);
  for (const side of [-1, 1]) {
    const x0 = side * AW;
    const x1 = side * (AW + SLIT.deep);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(long, ARM.slit.high).rotateY((-side * Math.PI) / 2), dark);
    pane.position.set(x1, ARM.slit.y, mid);
    zone.add(pane);
    panes.push(pane);
    const [xa, xb] = side > 0 ? [x0, x1] : [x1, x0];
    level(kit, s.frame, 1, SLIT.y0, xa, xb, SLIT.z0, SLIT.z1);
    level(kit, s.frame, -1, SLIT.y1, xa, xb, SLIT.z0, SLIT.z1);
    across(kit, s.frame, 1, SLIT.z0, xa, xb, SLIT.y0, SLIT.y1);
    across(kit, s.frame, -1, SLIT.z1, xa, xb, SLIT.y0, SLIT.y1);
    const face = side * (AW - 0.012);
    for (const y of [SLIT.y0 - 0.02, SLIT.y1 + 0.02]) kit.add(new THREE.BoxGeometry(0.024, 0.04, long + 0.08), trim, face, y, mid);
    kit.add(new THREE.BoxGeometry(0.03, 0.03, long), s.frame, face, SLIT.y0 - 0.045, mid);  // the sill's lip
  }
  return panes;
}

// The hole over the hatch: a rim round its edge at the floor, the seal skirt down to the hatch's
// collar, the collar's top where the seal meets it, and bolts round the rim.
function hatchHole(kit, s, trim) {
  const rim = new THREE.TorusGeometry(HOLE - 0.012, 0.022, 6, 40).rotateX(Math.PI / 2);
  kit.add(rim, trim, 0, DECK + 0.004, 0);
  const deep = DECK - LIP + 0.03;
  const skirt = worn(std('#30363C', { rough: 0.7, metal: 0.3, side: THREE.BackSide }), { set: 'rubber', setScale: 0.8, setStrength: [1, 1.4, 0.8] });
  kit.add(new THREE.CylinderGeometry(HOLE - 0.01, HATCH.hole + 0.02, deep, 32, 1, true), skirt, 0, LIP + deep / 2 - 0.03, 0);
  kit.add(new THREE.RingGeometry(HATCH.hole, HATCH.hole + 0.03, 32).rotateX(-Math.PI / 2), s.steel, 0, LIP + 0.004, 0);
  for (let k = 0; k < 12; k += 1) {
    const a = ((k + 0.5) * TAU) / 12;
    kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 6), s.frame, Math.cos(a) * (HOLE - 0.012), DECK + 0.026, Math.sin(a) * (HOLE - 0.012));
  }
}

// The grab rails along both walls of the arm beside the hole, on three brackets each.
function grabRails(kit, trim) {
  const y = DECK + 1.0;
  const x = AW - 0.1;
  const from = -0.85;
  const to = 0.52;
  for (const side of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(0.02, 0.02, to - from, 8).rotateX(Math.PI / 2), trim, side * x, y, (from + to) / 2);
    for (const z of [from + 0.05, (from + to) / 2, to - 0.05]) kit.add(new THREE.BoxGeometry(0.1, 0.03, 0.03), trim, side * (x + 0.05), y, z);
  }
}

// The head of the ladder: two rails rising out of the hole on its forward side, each topped by a
// hoop bent back over the hole to take hold of, a rung at the floor and the brackets that hold the
// rails to the rim.
function ladderHead(zone, steel, dark) {
  const ladder = new THREE.Group();
  ladder.name = 'tie-hatch-ladder-rails';
  zone.add(ladder);
  const kit = batch();
  const bottom = LIP + 0.01;
  const { x, z, top, hoop, r } = LADDER;
  for (const side of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(r, r, top - bottom, 10), steel, side * x, (top + bottom) / 2, z);
    kit.add(new THREE.TorusGeometry(hoop, r, 6, 10, Math.PI).rotateY(Math.PI / 2), steel, side * x, top, z - hoop);
    kit.add(new THREE.CylinderGeometry(r, r, 0.16, 10), steel, side * x, top - 0.08, z - 2 * hoop);
    kit.add(new THREE.SphereGeometry(r * 1.2, 8, 6), steel, side * x, top - 0.16, z - 2 * hoop);
    kit.add(new THREE.BoxGeometry(0.04, 0.05, HOLE - z + 0.02), dark, side * x, DECK - 0.025, (HOLE + z) / 2);
  }
  kit.add(new THREE.CylinderGeometry(0.018, 0.018, 2 * x, 8).rotateZ(Math.PI / 2), steel, 0, DECK - 0.03, z);
  kit.add(new THREE.BoxGeometry(2 * x + 0.06, 0.04, 0.03), dark, 0, top - 0.42, z + 0.02);  // a cross brace between the rails
  // The group stands at the ladder's head on the deck, where the control is found; its parts are
  // built in the tube's coordinates and set back by as much.
  for (const part of kit.done(ladder, false)) part.position.set(0, -DECK, -z);
  ladder.position.set(0, DECK, z);
  // What the control is worked by: an invisible box round the head above the deck, put away
  // (idle) while the owner is down in the ball, where the rails show up through the hatch.
  const pick = new THREE.Group();
  pick.name = 'tie-hatch-ladder';
  const box = new THREE.Mesh(new THREE.BoxGeometry(2 * x + 0.12, top - DECK + 0.04, 2 * hoop + 0.12), new THREE.MeshBasicMaterial({ visible: false }));
  box.position.set(0, (top - DECK) / 2, -hoop);
  pick.add(box);
  pick.position.copy(ladder.position);
  zone.add(pick);
  return { ladder, pick };
}

// The red lamp on the ceiling over the hatch: a dark base, a red lens and a cage of four bars.
function hatchLamp(zone, kit, s) {
  const y = DECK + AH;
  kit.add(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 16), s.frame, 0, y - 0.015, RED.z);
  for (let k = 0; k < 4; k += 1) {
    const a = (k * TAU) / 4 + Math.PI / 4;
    kit.bar([Math.cos(a) * 0.07, y - 0.03, RED.z + Math.sin(a) * 0.07], [Math.cos(a) * 0.03, y - 0.1, RED.z + Math.sin(a) * 0.03], 0.012, 0.012, s.steel);
  }
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2), basic(PAL.red, { fog: false }));
  lens.position.set(0, y - 0.03, RED.z);
  zone.add(lens);
  const halo = glow(zone, PAL.red, 0.42, 0, y - 0.08, RED.z, 0.55);
  const lamp = new THREE.PointLight(PAL.red, RED.power, RED.reach, RED.decay);
  lamp.position.set(0, y - 0.3, RED.z);
  zone.add(lamp);
  return { lens, halo, lamp };
}

// The inside of the door: its leaf, with stiffening ribs, stiles and a pull, which slides down
// into the sill as the doors open.
function doorLeaf(zone, s) {
  const leaf = new THREE.Group();
  zone.add(leaf);
  const kit = batch();
  const plate = worn(std('#56606A', { rough: 0.6, metal: 0.3 }), ENAMEL);
  const w = DOOR.wide - 0.004;
  kit.add(new THREE.BoxGeometry(w, DOOR.high, 0.04), plate, 0, DECK + DOOR.high / 2, LEAF - 0.02);
  for (const y of [0.5, 1.0, 1.55]) kit.add(new THREE.BoxGeometry(w - 0.12, 0.045, 0.022), s.steel, 0, DECK + y, LEAF + 0.011);
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.05, DOOR.high - 0.1, 0.02), s.steel, side * (w / 2 - 0.05), DECK + DOOR.high / 2, LEAF + 0.01);
  kit.add(new THREE.BoxGeometry(0.035, 0.32, 0.03), s.frame, -0.32, DECK + 1.15, LEAF + 0.03);  // the pull
  kit.add(new THREE.BoxGeometry(w - 0.12, 0.06, 0.016), s.frame, 0, DECK + DOOR.high - 0.12, LEAF + 0.008);
  kit.done(leaf, false);
  return leaf;
}

// The photographed grain the tube's own surfaces wear over their colours (wear.js): moulded enamel
// on the panels, brushed metal on the ribs and the trim, kept clean as the rest of the ship is.
const WORN = { ship: 'tie', room: 'room', ahead: 0, scale: 1, grime: 0.12, chips: 0, relief: 0.1, spread: 0.12, dirt: '#15171A', fill: 2 };
const ENAMEL = { set: 'plastic', setScale: 0.35, setStrength: [0.25, 2, 0.7], mirror: 0.35 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.4, 1.8, 1.2], mirror: 0.55 };
const worn = (material, how) => wear(material, { ...WORN, ...how });

export function build({ zones }) {
  const zone = zones.tube;
  const s = surfaces();
  const kit = batch();

  const panel = worn(std('#2E3339', { rough: 0.6, metal: 0.15 }), ENAMEL);
  const deck = worn(std('#343B43', { rough: 0.65, metal: 0.4 }), { set: 'steel', setScale: 0.6, setStrength: [1, 1, 1], mirror: 0.3 });
  const roof = worn(std('#2A2F35', { rough: 0.75 }), { ...ENAMEL, mirror: 0.15 });
  const kick = worn(std('#1C2025', { rough: 0.7, metal: 0.3 }), { set: 'rubber', setScale: 1.2, setStrength: [1, 1.2, 1], mirror: 0.2 });
  const ribs = worn(std('#3A4047', { rough: 0.55, metal: 0.35 }), { ...BRUSHED, fill: 3 });
  const trim = worn(std('#7A838C', { rough: 0.45, metal: 0.5 }), BRUSHED);
  const trough = worn(std('#15181C', { rough: 0.6 }), ENAMEL);
  const tray = worn(std('#24282D', { rough: 0.5, metal: 0.3 }), { ...ENAMEL, fill: 7 });
  const lens = std('#5A0C08', { rough: 0.2, emissive: PAL.red, ei: 0.95 });
  lens.emissiveMap = canvasTex(4, 64, lensGlow);
  const slot = basic('#06080A');
  const seam = PANEL.deep;

  // The housing: grating from the door's slot to the collar, the walls over their kick plates,
  // the ceiling, and the after wall round the doorway.
  level(kit, slot, 1, DECK - GRATE.deep, -HW - seam, HW + seam, SILL, JOIN);
  grating(kit, deck, HW, SILL, JOIN);
  level(kit, slot, 1, DECK, -HW, HW, BACK, SILL);
  const housing = bays(RIBS.housing, BACK, JOIN);
  for (const side of [-1, 1]) {
    wall(kit, trough, side, HW + seam, BACK, JOIN, DECK - GRATE.deep, DECK + HH + seam);
    for (const bay of housing) {
      slab(kit, kick, 0, -side, side * HW, ...rows(0, KICK), bay);
      for (const row of rows(KICK, HH / 4, HH / 2, (HH * 3) / 4, HH)) slab(kit, panel, 0, -side, side * HW, row, bay);
    }
  }
  ceiling(kit, roof, trough, HW, HH, BACK, JOIN, housing);
  const half = DOOR.wide / 2;
  for (const side of [-1, 1]) across(kit, panel, 1, BACK, side > 0 ? half : -HW, side > 0 ? HW : -half, DECK, DECK + HH);
  across(kit, panel, 1, BACK, -half, half, DECK + DOOR.high, DECK + HH);
  // The doorway's frame: jambs, a header and a lamp over it, and the sill across the slot.
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.06, DOOR.high + 0.02, 0.12), trim, side * (half + 0.03), DECK + DOOR.high / 2, BACK + 0.06);
  kit.add(new THREE.BoxGeometry(DOOR.wide + 0.12, 0.08, 0.12), trim, 0, DECK + DOOR.high + 0.04, BACK + 0.06);
  kit.add(new THREE.BoxGeometry(0.22, 0.035, 0.02), lit(PAL.red), 0, DECK + DOOR.high + 0.11, BACK + 0.012);
  kit.add(new THREE.BoxGeometry(DOOR.wide + 0.1, 0.012, 0.03), trim, 0, DECK + 0.006, SILL + 0.005);

  // The collar where the arm leaves the housing: the step from the housing's section down to the
  // arm's, faced aft, and a heavy frame round the arm's mouth.
  for (const side of [-1, 1]) across(kit, kick, -1, JOIN, side > 0 ? AW : -HW, side > 0 ? HW : -AW, DECK, DECK + AH);
  across(kit, kick, -1, JOIN, -HW, HW, DECK + AH, DECK + HH);
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.07, AH, 0.1), trim, side * (AW + 0.005), DECK + AH / 2, JOIN - 0.03);
  kit.add(new THREE.BoxGeometry(2 * AW + 0.08, 0.08, 0.1), trim, 0, DECK + AH - 0.03, JOIN - 0.03);
  kit.add(new THREE.BoxGeometry(2 * HW, 0.02, 0.12), trim, 0, DECK + 0.01, JOIN);

  // The arm: the floor round the hole, the walls with the slits cut in them, the ceiling and the
  // closed forward end.
  armFloor(kit, slot, DECK - GRATE.deep);
  grating(kit, deck, AW, JOIN, NOSE);
  const arm = bays(RIBS.arm, JOIN, NOSE);
  const [under, over] = [SLIT.y0 - DECK, SLIT.y1 - DECK];
  for (const side of [-1, 1]) {
    wall(kit, trough, side, AW + seam, JOIN, NOSE + seam, DECK - GRATE.deep, SLIT.y0);
    wall(kit, trough, side, AW + seam, JOIN, NOSE + seam, SLIT.y1, DECK + AH + seam);
    wall(kit, trough, side, AW + seam, JOIN, SLIT.z0, SLIT.y0, SLIT.y1);
    wall(kit, trough, side, AW + seam, SLIT.z1, NOSE + seam, SLIT.y0, SLIT.y1);
    for (const bay of arm) {
      slab(kit, kick, 0, -side, side * AW, ...rows(0, KICK), bay);
      const cut = bay[1] > SLIT.z0 && bay[0] < SLIT.z1;
      for (const row of cut ? [...rows(KICK, HH / 4, HH / 2, under), ...rows(over, AH)] : rows(KICK, HH / 4, HH / 2, (HH * 3) / 4, AH)) slab(kit, panel, 0, -side, side * AW, row, bay);
    }
  }
  ceiling(kit, roof, trough, AW, AH, JOIN, NOSE, arm);
  across(kit, trough, -1, NOSE + seam, -AW - seam, AW + seam, DECK - GRATE.deep, DECK + AH + seam);
  for (const row of rows(0, KICK, HH / 4, HH / 2, (HH * 3) / 4, AH)) slab(kit, row[0] === DECK ? kick : panel, 2, -1, NOSE, [-AW, AW], row);

  // The ribs, the light down the ceiling, the slits, the hole, the rails and the panels.
  for (const z of RIBS.housing) rib(kit, ribs, z, HW, HH);
  for (const z of RIBS.arm) rib(kit, ribs, z, AW, AH, Math.abs(z) > HOLE + 0.04);
  const bars = basic('#FFFFFF', { fog: false });
  bars.map = canvasTex(64, 4, barGlow);
  wallBars(kit, bars, trough, tray, BARS.housing, BARS.wide[0], HW);
  wallBars(kit, bars, trough, tray, BARS.arm, BARS.wide[1], AW);
  wallLamps(kit, trough, lens, s.frame);
  vents(kit, slot, ribs);
  // The bezels round the door's panel, the seal's by the collar and the seal's on the end wall.
  bezel(kit, ribs, [-HW + 0.008, DECK + 1.25, BACK + 0.38], 0.2, 0.3, 'x', 0.024);
  bezel(kit, ribs, [HW - 0.008, DECK + 1.3, JOIN - 0.35], 0.36, 0.26, 'x', 0.024);
  bezel(kit, ribs, [-0.12, DECK + 1.32, NOSE - 0.018], 0.36, 0.26, 'z', 0.016);
  const panes = slits(zone, kit, s, trim);
  hatchHole(kit, s, trim);
  grabRails(kit, trim);
  const red = hatchLamp(zone, kit, s);
  kit.done(zone, false);

  sign(zone, 0.2, 0.3, doorPanel, { x: -HW + 0.006, y: DECK + 1.25, z: BACK + 0.38, ry: Math.PI / 2, ppm: 400, fog: false });
  sign(zone, 0.36, 0.26, sealPanel, { x: HW - 0.006, y: DECK + 1.3, z: JOIN - 0.35, ry: -Math.PI / 2, ppm: 400, fog: false });

  const { ladder, pick } = ladderHead(zone, trim, s.frame);

  // The forward end wall: the seal's control panel and its stencil, a frame round them, and a
  // run of conduit down from the ceiling into a junction box at the kick plate.
  sign(zone, 0.36, 0.26, sealPanel, { x: -0.12, y: DECK + 1.32, z: NOSE - 0.018, ry: Math.PI, ppm: 400, fog: false });
  sign(zone, 0.46, 0.08, sealStencil, { x: -0.12, y: DECK + 1.53, z: NOSE - 0.018, ry: Math.PI, ppm: 600, fog: false });
  const end = batch();
  end.add(new THREE.BoxGeometry(0.44, 0.34, 0.03), s.frame, -0.12, DECK + 1.33, NOSE - 0.0);
  for (const dx of [0.24, 0.29]) {
    end.add(new THREE.CylinderGeometry(0.018, 0.018, AH - 0.32, 8), trim, dx, DECK + 0.3 + (AH - 0.32) / 2, NOSE - 0.04);
    for (const y of [0.6, 1.2, 1.8]) end.add(new THREE.BoxGeometry(0.03, 0.03, 0.05), s.frame, dx, DECK + y, NOSE - 0.025);
  }
  end.add(new THREE.BoxGeometry(0.16, 0.2, 0.08), s.frame, 0.265, DECK + 0.22, NOSE - 0.04);
  end.add(new THREE.BoxGeometry(0.04, 0.012, 0.004), lit(PAL.green), 0.265, DECK + 0.27, NOSE - 0.082);
  end.done(zone, false);
  const leaf = doorLeaf(zone, s);

  // The tube's two lights: the cold white of the light-bar columns, and the red lamp over the hatch.
  const strip = new THREE.PointLight(PAL.white, STRIP.white, STRIP.reach, STRIP.decay);
  strip.position.set(0, DECK + STRIP.y, STRIP.z);
  zone.add(strip);
  return { ladder, pick, leaf, panes, strip, ...red, ajar: null, until: -1 };
}

export const controls = [
  {
    id: 'tie-ladder-down',
    part: 'tie-hatch-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Hatch: climb down into the cockpit',
    // The climb ends in the pilot's seat, facing the window, the hangar ahead.
    to: { at: LANDING.floor, from: LANDING.top, facing: Math.PI, pitch: -0.1, seconds: 3.0, how: 'climb', sit: PILOT },
  },
];

const LENS = new THREE.Color(PAL.red);
// The hatch lamp pulses while the way in is moving (the arm running out or back, the lid
// swinging) and burns steady otherwise.
export function idle(t, own, drive = {}, room = {}) {
  if (!own?.lamp) return;
  own.pick.visible = drive.zone === undefined || drive.zone === 'tube';
  // Direct boarding puts the owner in the housing with the berth door shut. Open the room lid
  // at the ladder on that route too. The cockpit owns the request when climbing from below.
  const climbing = drive.phase === 'docked' && drive.zone === 'tube' && drive.feet?.z >= LADDER_APPROACH;
  if (room.cockpit && (climbing || own.climbing)) room.cockpit.climbing = climbing;
  own.climbing = climbing;
  const ajar = drive.ajar ?? 0;
  if (own.ajar !== null && Math.abs(ajar - own.ajar) > 1e-5) own.until = t + 0.25;
  own.ajar = ajar;
  const beat = t < own.until ? 0.2 + 0.8 * Math.max(0, Math.sin(t * TAU * 1.8)) : 1;
  own.lamp.intensity = RED.power * beat;
  own.halo.material.opacity = 0.55 * beat;
  own.lens.material.color.copy(LENS).multiplyScalar(0.3 + 0.7 * beat);
}

// The way in, as the doors open (ajar 0 shut to 1 open): with the hull's parts, the arm runs out,
// its seal lowers, the door slides down and the hatch lid swings up (gantry.js, by plan.js TIMING).
// The inside of the door slides down with the outside leaf.
export function doors(ajar, parts, room) {
  if (parts && parts.launchAjar === undefined) poseDoors(ajar, parts);
  const own = room?.boarding;
  if (!own?.leaf) return;
  const k = between(ajar, ...TIMING.door);
  own.leaf.position.y = DOOR.travel * k;
  own.leaf.visible = k < 1;
}

function poseDoors(ajar, parts) {
  if (parts.boardingAjar === ajar) return;
  parts.boardingAjar = ajar;
  hullDoors(ajar, parts);
}

// The exterior sortie owns the boarding hardware while the cabin waits for the flight camera.
// Close in the normal order during spool-up, while the hull is still on its cradle.
export function flightDoors(parts, _burn, { state, progress }) {
  if (state === 'docked' || state === 'away') {
    poseDoors(0, parts);
    delete parts.launchAjar;
    return;
  }
  parts.launchAjar ??= parts.boardingAjar ?? 0;
  const ajar = state === 'winding' ? parts.launchAjar * (1 - between(progress, 0, 0.4)) : 0;
  poseDoors(ajar, parts);
}

///////////////
// Outside: the doorway lit from within
///////////////

// How far the hull's door has slid down, 0 shut to 1 open.
const opened = (parts) => Math.min(1, Math.max(0, (parts?.door?.position.y ?? 0) / DOOR.travel));

// The spill of the tube's cold light out over the platform as the door slides down: a pool of
// light on the platform's deck, a soft glow in the doorway, and the lamp over the door, red while
// the door is shut and white once it is open.
export function cockpit(g, m, parts = {}) {
  const pool = canvasTex(128, 128, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, h, 0, w / 2, h, h);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  });
  const spill = basic(PAL.white, { additive: true, fog: false });
  spill.map = pool;
  spill.opacity = 0;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), spill);
  floor.position.set(0, DECK + 0.012, BACK - 0.75);
  g.add(floor);
  const haze = glow(g, PAL.white, 1.9, 0, DECK + 1.1, BACK - 0.2, 0);
  const shut = new THREE.Color(PAL.red);
  const open = new THREE.Color(PAL.white);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.03), basic(PAL.red, { fog: false }));
  lamp.position.set(0, DECK + 2.13, BACK - 0.02);
  g.add(lamp);
  const halo = glow(g, PAL.red, 0.5, 0, DECK + 2.13, BACK - 0.06, 0.6);
  const update = () => {
    const k = opened(parts);
    spill.opacity = 0.5 * k;
    haze.material.opacity = 0.28 * k;
    lamp.material.color.copy(shut).lerp(open, k);
    halo.material.color.copy(lamp.material.color);
  };
  for (const piece of [floor, haze, lamp, halo]) piece.onBeforeRender = update;
  update();
  return {};
}
