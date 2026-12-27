// Deck 6 treatment ward, diagnostic wall and doctor's office. The exam and biobed bays
// share an open aisle, with curtains confined to the equipment side of the floor.
import { THREE, std, basic, box, cyl, glow, sign, text, fitFont } from '../../../storyboard/rig.js';
import { KELVIN, SICKBAY } from './plan.js';
import { FACE, hash, pile, tiled, board, keys, placard } from './engineering.js';
import { alarm, alertPanel, flash, hitBox, findable, found, mirrorRoom, roundedBox, smoothed } from './kit.js';
import { occlude, palette, surroundings, wear } from '../../../storyboard/shipkit.js';

const { Y, BEARING, DEEP, C, TALL, EXAM, WARD, OFFICE, V, DOOR, INNER, BEDS, PANEL, BARS, FRAME, point, IN, ALONE, STAND_IN, SPAWN } = SICKBAY;
export const { AREAS, DOORWAYS } = SICKBAY;

const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };

///////////////
// Surfaces
///////////////

const BED = KELVIN.sickbay.bed;
const WARD_END = WARD[1];
const DIAGNOSTIC = { u: OFFICE[0] - 0.12, v: 1.65, y: 1.77, w: 3.28, h: 1.72 };

// None of these glows: the lamps, the room's soft light and the fill (worn, below) light them.
function finish(kelvin) {
  const textile = std('#FFFFFF', { rough: 0.98 });
  textile.map = tiled(128, ribbing, (EXAM[1] - WARD[0]) / 0.6, 1);
  const paint = (color, rough, metal = 0, side = THREE.FrontSide) => std(color, { rough, metal, side, flat: false });
  return {
    ...kelvin,
    textile,
    floor: paint('#B3B6AC', 0.42),
    ivory: paint('#DFE2D9', 0.4),
    wall: paint('#ACB9B2', 0.6),
    navy: paint('#3A5261', 0.44, 0.12),
    walnut: paint('#6E4636', 0.4),
    ceiling: paint('#28373C', 0.77),
    graphite: paint('#202B33', 0.5, 0.19),
    linen: paint('#9EA5A8', 0.86),
    cushion: paint('#737E82', 0.6),
    curtain: paint('#9A9891', 0.9, 0, THREE.DoubleSide),
    chrome: paint('#ABB9BD', 0.32, 0.45),
    hood: paint('#E5E9E6', 0.42, 0, THREE.DoubleSide),
    steel: paint('#B9C1C6', 0.3, 0.7),
    brass: paint('#B08A3C', 0.35, 0.7),
    satchel: paint('#4A3324', 0.6),
    shade: paint('#2E5A3A', 0.5),
    pot: paint('#6A4A2E', 0.8),
    leaf: paint('#3E7C4A', 0.7),
    bottles: ['#5E8A82', '#AF815E', '#7192AF'].map((color) => paint(color, 0.25)),
  };
}

function ribbing(pen, w, h) {
  pen.fillStyle = '#405B6C';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 16; k += 1) {
    const x = k * w / 16;
    pen.fillStyle = '#29434F';
    pen.fillRect(x, 0, w / 30, h);
    pen.fillStyle = '#637E8D';
    pen.fillRect(x + w / 30, 0, w / 90, h);
  }
}

// A plate or a cushion with rounded corners, its rims eased by `ease`.
function roundSolid(w, h, d, r, ease = 0.012) {
  const soft = Math.min(ease, d * 0.36, r * 0.6);
  const a = w / 2;
  const b = h / 2;
  const edge = new THREE.Shape();
  edge.moveTo(-a + r, -b);
  edge.lineTo(a - r, -b);
  edge.quadraticCurveTo(a, -b, a, -b + r);
  edge.lineTo(a, b - r);
  edge.quadraticCurveTo(a, b, a - r, b);
  edge.lineTo(-a + r, b);
  edge.quadraticCurveTo(-a, b, -a, b - r);
  edge.lineTo(-a, -b + r);
  edge.quadraticCurveTo(-a, -b, -a + r, -b);
  const deep = d - soft * 2;
  return smoothed(new THREE.ExtrudeGeometry(edge, {
    depth: deep, curveSegments: r > 0.06 ? 5 : 3, bevelEnabled: true, bevelSegments: soft > 0.0125 ? 2 : 1, bevelSize: soft, bevelThickness: soft, bevelOffset: -soft,
  }).translate(0, 0, -deep / 2), 0.9);
}

// A box with its edges eased, so they catch the light. Slivers and lamps keep plain edges: nothing
// would show on them.
function eased(material, w, h, d, r = 0.012) {
  const thin = Math.min(w, h, d);
  const sliver = thin < 0.02 || (thin < 0.035 && Math.max(w, h, d) < 0.2);
  return sliver || !material.isMeshStandardMaterial ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, Math.min(r, thin * 0.34));
}

// A turned part from the profile up its side, [radius, height] from the foot.
const turned = (profile, sides) => smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), 0.9);

// A round part, its rims eased the same way.
function drum(top, base, h, sides = 10) {
  const wide = Math.max(top, base);
  const n = Math.max(sides, wide > 0.1 ? 40 : wide > 0.036 ? 24 : 14);
  if (h < 0.015 || wide < 0.02) return new THREE.CylinderGeometry(top, base, h, n);
  const r = Math.min(0.01, h * 0.3, top * 0.4, base * 0.4);
  const rim = (radius, end) => [0, 1, 2].map((i) => {
    const a = (Math.PI / 4) * (end < 0 ? i : 2 - i);
    return [radius - r + r * Math.sin(a), end * (h / 2 - r + r * Math.cos(a))];
  });
  return turned([[0, -h / 2], ...rim(base, -1), ...rim(top, 1), [0, h / 2]], n);
}

// A pile of eased parts. The fourth number of a part's place moves nothing: it counts in the mark
// its join is known by (fixed.js), so a join stored when the parts were sharp is not taken for it.
const EASED = 0.01;
function heaped(parent) {
  const heap = pile(parent);
  const put = (material, geometry, at = [0, 0, 0], turn) => heap.put(material, geometry, [...at, EASED], turn);
  return {
    put,
    done: heap.done,
    // Walls, floors and ceilings, whose edges meet others.
    plain: (material, w, h, d, at, turn) => put(material, () => new THREE.BoxGeometry(w, h, d), at, turn),
    box: (material, w, h, d, at, turn, r) => put(material, () => eased(material, w, h, d, r), at, turn),
    cyl: (material, r0, r1, h, at, turn, sides) => put(material, () => drum(r0, r1, h, sides), at, turn),
    rod: (material, a, b, r) => heap.rod(material, a, b, r, 12),
  };
}

// One eased part on its own.
function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The medical viewer: the outline of a body, front on, its organs lit within it, a grid behind
// it, and its readings beside it. `scan`, 0 to 1, is how far a scan has run down the body: a bright
// line at that height, the body lit above it; below 0 there is none.
function viewer(pen, w, h, scan = -1) {
  const wash = pen.createLinearGradient(0, h, w, 0);
  wash.addColorStop(0, '#101E2A');
  wash.addColorStop(0.53, '#163840');
  wash.addColorStop(1, '#2B6571');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(109, 211, 232, 0.15)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += w / 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y < h; y += h / 10) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  // The outline, from the crown round the right side and back up the left.
  const cx = w * 0.3;
  const s = h / 100;
  const half = [[0, 4], [5, 5], [7, 10], [6, 15], [4, 18], [4, 21], [13, 24], [17, 28], [19, 42], [21, 56], [22, 60], [19, 61], [16, 47], [14, 36], [13, 46], [14, 56], [12, 76], [11, 94], [13, 97], [5, 97], [5, 78], [3, 60], [0, 58]];
  pen.beginPath();
  half.forEach(([x, y], i) => (i ? pen.lineTo(cx + x * s, y * s) : pen.moveTo(cx + x * s, y * s)));
  [...half].reverse().forEach(([x, y]) => pen.lineTo(cx - x * s, y * s));
  pen.closePath();
  pen.fillStyle = 'rgba(109, 211, 232, 0.08)';
  pen.fill();
  pen.strokeStyle = '#A0DADC';
  pen.lineWidth = Math.max(2, h * 0.007);
  pen.stroke();
  pen.strokeStyle = '#82C3C9';
  pen.lineWidth = Math.max(1, h * 0.006);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 6; row += 1) {
      const dy = 27 + row * 2.2;
      pen.beginPath();
      pen.moveTo(cx, s * dy);
      pen.quadraticCurveTo(cx + side * s * 10, s * (dy - 1.5), cx + side * s * (11 - row * 0.5), s * (dy + 4));
      pen.stroke();
    }
  }
  pen.beginPath();
  pen.moveTo(cx, s * 20);
  pen.lineTo(cx, s * 55);
  pen.stroke();
  // The heart, the lungs, and the brain, lit.
  pen.fillStyle = 'rgba(232, 64, 46, 0.75)';
  pen.beginPath();
  pen.arc(cx + 2.5 * s, 33 * s, 3.2 * s, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = 'rgba(79, 195, 107, 0.45)';
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(cx + side * 6.5 * s, 32 * s, 4 * s, 7 * s, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(245, 179, 35, 0.6)';
  pen.beginPath();
  pen.arc(cx, 9 * s, 3.4 * s, 0, Math.PI * 2);
  pen.fill();
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.24 + i * 0.13);
    const label = ['RESP', 'CARD', 'NEUR', 'O2 SAT', 'TEMP'][i];
    text(pen, label, w * 0.56, y - h * 0.022, { font: `700 ${Math.round(h * 0.045)}px ${FACE}`, color: '#C6E4E8' });
    const reading = scan >= 0 ? 0.5 + 0.5 * Math.sin(scan * 14 + i * 2.1) : 1;
    for (let tick = 0; tick < 10; tick += 1) {
      pen.fillStyle = tick < (3 + hash(i + 4) * 7) * reading ? i % 2 ? '#79BEC7' : '#B0E8E8' : '#29515B';
      pen.fillRect(w * (0.56 + tick * 0.038), y, w * 0.033, h * 0.027);
    }
  }
  if (scan >= 0) {
    const y = h * scan;
    pen.fillStyle = 'rgba(109, 211, 232, 0.16)';
    pen.fillRect(0, 0, w * 0.52, y);
    pen.fillStyle = '#C8F6FF';
    pen.fillRect(0, y - 2, w * 0.52, 4);
    text(pen, 'SCANNING', w * 0.56, h * 0.95, { font: `700 ${Math.round(h * 0.066)}px ${FACE}`, color: '#A9EEF3', track: '2px' });
  } else {
    text(pen, 'ANATOMICAL SCAN', w * 0.56, h * 0.95, { font: `700 ${Math.round(h * 0.049)}px ${FACE}`, color: '#8BC5CB', track: '1px' });
  }
}

// The doctor's desk viewer: the sessions of the space, whoever needs the owner first, one to a
// row in the colour of its state; how to start a space when there is none.
function deskSessions(sessions, empty) {
  return (pen, w, h) => {
    pen.fillStyle = '#06141C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#2E6F86';
    pen.fillRect(0, 0, w, h * 0.16);
    text(pen, 'SESSIONS', w * 0.05, h * 0.12, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: '#E6F6FA', track: '2px' });
    if (empty) {
      for (const [line, y] of [['No space yet:', 0.45], ['press Shift N', 0.65]]) text(pen, line, w * 0.05, h * y, { font: fitFont(pen, line, w * 0.9, Math.round(h * 0.14), FACE, 700, 0), color: '#FFD27A' });
      return;
    }
    if (!sessions.length) return text(pen, 'No sessions', w * 0.05, h * 0.5, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: '#9AA4AE' });
    const slot = (h * 0.8) / 4;
    sessions.slice(0, 4).forEach((entry, i) => {
      const y = h * 0.19 + slot * i;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(w * 0.04, y + slot * 0.15, w * 0.025, slot * 0.7);
      text(pen, entry.name, w * 0.1, y + slot * 0.5, { font: fitFont(pen, entry.name, w * 0.86, Math.round(slot * 0.4), FACE, 700, 0), color: '#EDE7D6' });
      text(pen, WORD[entry.status] ?? WORD.unknown, w * 0.1, y + slot * 0.9, { font: `700 ${Math.round(slot * 0.26)}px ${FACE}`, color: hue, track: '1px' });
    });
  };
}

// A biobed's readout: its frame, the slots its bars rise in, the scale its pointer moves on, and
// the words. `entry` is the session it watches, or null for an empty bed; `line` is what an empty
// bed says instead, if anything; `tag` is the small line under the bars.
function readout(entry, line, tag) {
  return (pen, w, h) => {
    pen.fillStyle = '#132A34';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#577581';
    pen.lineWidth = Math.max(3, w * 0.008);
    pen.strokeRect(4, 4, w - 8, h - 8);
    const hue = entry ? HUE[entry.status] ?? HUE.unknown : '#71898B';
    // Across the top: the session's name, and its state.
    pen.fillStyle = entry ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0)';
    pen.fillRect(8, 8, w - 16, h * 0.2);
    const name = entry ? entry.name : line ? '' : 'VACANT';
    text(pen, name, w * 0.04, h * 0.175, { font: fitFont(pen, name || '-', w * 0.53, Math.round(h * 0.16), FACE, 700, 1), color: entry ? '#EDE7D6' : '#91AFB4', track: '1px' });
    if (entry) {
      const word = WORD[entry.status] ?? WORD.unknown;
      text(pen, word, w * 0.96, h * 0.155, { font: fitFont(pen, word, w * 0.36, Math.round(h * 0.09), FACE, 700, 2), color: hue, align: 'right', track: '2px' });
    }
    // The slots of the bars.
    for (let i = 0; i < BARS; i += 1) {
      const x = w * (0.06 + i * 0.105);
      pen.fillStyle = '#213F4D';
      pen.fillRect(x, h * 0.3, w * 0.07, h * 0.52);
      // Its graded scale beside it: a long mark every fifth, short ones between, the top in red.
      for (let k = 0; k <= 10; k += 1) {
        const y = h * (0.82 - k * 0.052);
        pen.fillStyle = k >= 8 ? '#C8352B' : '#59636C';
        pen.fillRect(x + w * 0.072, y - 1, w * (k % 5 ? 0.012 : 0.024), 2);
      }
    }
    text(pen, tag, w * 0.06, h * 0.93, { font: `600 ${Math.round(h * 0.065)}px ${FACE}`, color: '#7D8790', track: '1px' });
    // The scale of the context used, 0 at the foot to 100 at the head.
    const sx = w * 0.7;
    pen.fillStyle = '#213F4D';
    pen.fillRect(sx, h * 0.3, w * 0.05, h * 0.52);
    for (let k = 0; k <= 10; k += 1) {
      const y = h * (0.82 - k * 0.052);
      pen.fillStyle = k >= 8 ? '#C8352B' : k >= 6 ? '#F5B323' : '#4FC36B';
      pen.fillRect(sx + w * 0.055, y - 1.5, w * (k % 5 ? 0.025 : 0.045), 3);
    }
    const ctx = entry && Number.isFinite(entry.ctx) ? entry.ctx : null;
    text(pen, 'CONTEXT', w * 0.725, h * 0.93, { font: `700 ${Math.round(h * 0.065)}px ${FACE}`, color: '#9AA4AE', align: 'center', track: '1px' });
    const reading = entry ? (ctx === null ? 'NO READING' : `${Math.round(ctx)}%`) : '';
    if (ctx === null && entry) {
      text(pen, 'NO', w * 0.895, h * 0.52, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#7D8790', align: 'center' });
      text(pen, 'READING', w * 0.895, h * 0.61, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#7D8790', align: 'center' });
    } else if (reading) {
      text(pen, reading, w * 0.96, h * 0.6, { font: `700 ${Math.round(h * 0.13)}px ${FACE}`, color: '#EDE7D6', align: 'right' });
    }
    keys(entry ? 3 + (RANK[entry.status] ?? 2) : 1, 1, 6, '#0A0C0F')(pen, w * 0.5, h * 0.1);
    // An empty ship's line, across the middle of the readout over its dark slots.
    if (!entry && line) {
      pen.fillStyle = 'rgba(10,12,15,0.82)';
      pen.fillRect(w * 0.03, h * 0.32, w * 0.94, h * 0.44);
      const [first, second] = line.includes(':') ? line.split(/:\s*/) : [line, ''];
      text(pen, second ? `${first}:` : first, w / 2, h * (second ? 0.5 : 0.58), { font: fitFont(pen, `${first}:`, w * 0.86, Math.round(h * 0.13), FACE, 700, 1), color: '#FFD27A', align: 'center', track: '1px' });
      if (second) text(pen, second, w / 2, h * 0.68, { font: fitFont(pen, second, w * 0.86, Math.round(h * 0.13), FACE, 700, 1), color: '#FFD27A', align: 'center', track: '1px' });
    }
  };
}

///////////////
// Building
///////////////

// The slate and walnut equipment wall is continuous across the open treatment aisle.
function shell(areas, m) {
  const { floor, textile } = m;
  const shells = areas.map(heaped);
  for (const [i, [u0, u1]] of [WARD, EXAM, OFFICE].entries()) {
    const p = shells[i];
    const w = u1 - u0;
    const u = (u1 + u0) / 2;
    p.plain(floor, w, 0.1, DEEP, [u, -0.05, 0]);
    p.plain(i < 2 ? m.ceiling : m.wall, w, 0.12, DEEP, [u, TALL + 0.04, 0]);
    p.plain(m.wall, w, TALL, 0.16, [u, TALL / 2, V[1] + 0.08]);
    p.box(m.navy, w, 0.1, 0.08, [u, 0.05, V[1] - 0.04]);
    for (const v of [-2.6, 0.6, 2.85]) {
      p.box(m.navy, w, 0.09, 0.21, [u, TALL - 0.056, v]);
      for (const k of [-1, 1]) p.box(m.white, w * 0.43, 0.012, 0.064, [u + k * w * 0.245, TALL - 0.103, v]);
    }
    if (i < 2) {
      for (const v of [-1.5, 1.5]) p.plain(textile, w, 0.012, 1.43, [u, 0.002, v]);
      p.box(m.walnut, w, 0.18, 0.22, [u, TALL - 0.12, V[1] - 0.16]);
    }
  }
  const [wardShell, examShell, officeShell] = shells;
  for (const [p, u, side] of [[wardShell, WARD[0], -1], [officeShell, OFFICE[1], 1]]) {
    p.plain(m.wall, 0.16, TALL, DEEP, [u + side * 0.08, TALL / 2, 0]);
    p.box(m.navy, 0.065, 0.12, DEEP, [u - side * 0.035, 0.06, 0]);
  }
  for (const [p, lo, hi] of [[wardShell, WARD[0], WARD_END], [examShell, WARD_END, -DOOR.wide / 2], [examShell, DOOR.wide / 2, EXAM[1]], [officeShell, OFFICE[0], OFFICE[1]]]) {
    const u = (lo + hi) / 2;
    const wide = hi - lo;
    p.plain(m.wall, wide, TALL, 0.18, [u, TALL / 2, V[0]]);
    p.box(m.navy, wide, 0.12, 0.06, [u, 0.06, V[0] + 0.105]);
    p.box(m.walnut, wide, 0.11, 0.035, [u, 2.71, V[0] + 0.105]);
  }
  const u = OFFICE[0];
  const d0 = INNER.v - INNER.wide / 2;
  const d1 = INNER.v + INNER.wide / 2;
  for (const [lo, hi] of [[V[0], d0], [d1, V[1]]]) examShell.plain(m.wall, 0.19, TALL, hi - lo, [u, TALL / 2, (lo + hi) / 2]);
  examShell.plain(m.wall, 0.19, TALL - INNER.high, INNER.wide, [u, (TALL + INNER.high) / 2, INNER.v]);
  for (const k of [-1, 1]) {
    examShell.box(m.chrome, 0.22, INNER.high, 0.045, [u, INNER.high / 2, INNER.v + k * INNER.wide / 2]);
    examShell.box(m.chrome, 0.052, DOOR.high, 0.24, [k * DOOR.wide / 2, DOOR.high / 2, V[0]]);
    examShell.box(m.white, 0.023, DOOR.high - 0.20, 0.018, [k * (DOOR.wide / 2 + 0.03), DOOR.high / 2, V[0] + 0.13]);
  }
  examShell.box(m.chrome, 0.22, 0.065, INNER.wide, [u, INNER.high, INNER.v]);
  examShell.box(m.navy, DOOR.wide, TALL - DOOR.high, 0.18, [0, (TALL + DOOR.high) / 2, V[0]]);
  examShell.box(m.chrome, DOOR.wide, 0.06, 0.22, [0, DOOR.high, V[0]]);
  shells.forEach((p) => p.done());
}

// The sliding doors: the pair from the corridor and one pair at each partition. Each leaf is
// kept with the way it slides open.
function doors(room, own, m) {
  own.doors = [];
  const pair = (at, open, wide, high, material, across) => {
    const leaves = [-1, 1].map((s) => {
      const leaf = across
        ? part(room, eased(material, wide / 2, high, 0.05), material, at[0] + s * (wide / 4), high / 2, at[1])
        : part(room, eased(material, 0.05, high, wide / 2), material, at[0], high / 2, at[1] + s * (wide / 4));
      const [wx, wz] = across ? [wide / 2 - 0.05, 0.018] : [0.018, wide / 2 - 0.05];
      part(leaf, eased(m.chrome, wx, 0.08, wz), m.chrome, across ? 0 : -0.031, 0.66, across ? 0.031 : 0);
      leaf.userData.home = across ? leaf.position.x : leaf.position.z;
      leaf.userData.side = s;
      return leaf;
    });
    own.doors.push({ leaves, across, wide, centre: point(at[0], Y, at[1]), open: 0, ...open });
  };
  pair([0, V[0]], {}, DOOR.wide, DOOR.high, m.navy, true);
  pair([EXAM[1], INNER.v], {}, INNER.wide, INNER.high, m.wall, false);
}

// Treatment beds have separate upholstered leaves, with metal pivots and a tapered pedestal.
function biobed(p, m, u, v, raised = 0.08) {
  p.put(m.ivory, () => roundSolid(0.72, 1.12, 0.10, 0.14, 0.03), [u, 0.07, v], [-Math.PI / 2, 0, 0]);
  p.cyl(m.ivory, 0.24, 0.31, 0.58, [u, 0.36, v], [0, 0, 0], 18);
  p.cyl(m.chrome, 0.25, 0.26, 0.055, [u, 0.49, v], [0, 0, 0], 18);
  p.put(m.navy, () => roundSolid(BED.width + 0.03, BED.length - 0.20, 0.085, 0.12, 0.02), [u, 0.65, v], [-Math.PI / 2, 0, 0]);
  for (const [offset, length, angle] of [[-0.83, 0.46, 0.17], [-0.16, 0.85, 0], [0.61, 0.76, -raised]]) {
    const y = 0.78 + (offset > 0 ? raised * 0.35 : 0);
    p.put(m.ivory, () => roundSolid(BED.width, length, 0.095, 0.09, 0.022), [u, y, v + offset], [-Math.PI / 2 + angle, 0, 0]);
    p.put(m.cushion, () => roundSolid(BED.width - 0.08, length - 0.028, 0.054, 0.075, 0.019), [u, y + 0.075, v + offset], [-Math.PI / 2 + angle, 0, 0]);
  }
  for (const k of [-1, 1]) p.cyl(m.chrome, 0.052, 0.052, 0.05, [u + k * 0.4, 0.77, v + 0.22], [0, 0, Math.PI / 2], 10);
  p.put(m.linen, () => roundSolid(BED.width + 0.009, 0.32, 0.036, 0.04), [u, BED.height, v - 0.46], [-Math.PI / 2, 0, 0]);
  for (const k of [-1, 1]) p.put(m.linen, () => roundSolid(0.32, 0.17, 0.02, 0.035), [u + k * 0.417, 0.82, v - 0.46], [0, Math.PI / 2, 0]);
  p.box(m.chrome, 0.56, 0.13, 0.025, [u, 0.73, v - 1.07], [-0.17, 0, 0]);
}

// Reflector glass shows its lens rings and facets in the face of the surgical lamp.
function lens(pen, w, h) {
  const r = w / 2;
  const wash = pen.createRadialGradient(r, r, 0, r, r, r);
  wash.addColorStop(0, '#E6F4EA');
  wash.addColorStop(0.44, '#CCDAD4');
  wash.addColorStop(0.85, '#96A8A8');
  wash.addColorStop(1, '#526C74');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i += 1) {
    const a = i * Math.PI / 12;
    pen.beginPath();
    pen.moveTo(r + Math.cos(a) * r * 0.19, r + Math.sin(a) * r * 0.19);
    pen.lineTo(r + Math.cos(a) * r * 0.92, r + Math.sin(a) * r * 0.92);
    pen.strokeStyle = i % 2 ? '#EFF6E9' : '#788E92';
    pen.lineWidth = w * 0.012;
    pen.stroke();
  }
  for (const k of [0.16, 0.32, 0.54, 0.78, 0.92]) {
    pen.beginPath();
    pen.arc(r, r, r * k, 0, Math.PI * 2);
    pen.strokeStyle = '#F3FAE8';
    pen.stroke();
  }
}

function treatmentLamp(parent, p, m, joints, radius, turn) {
  p.rod(m.ivory, joints[0], joints[1], 0.046);
  p.rod(m.ivory, joints[1], joints[2], 0.036);
  p.rod(m.chrome, joints[2], joints[3], 0.031);
  for (const at of joints.slice(1, 3)) p.cyl(m.chrome, 0.066, 0.066, 0.13, at, [0, 0, Math.PI / 2], 10);
  const head = new THREE.Group();
  head.position.set(...joints[3]);
  head.rotation.set(...turn);
  parent.add(head);
  part(head, drum(radius * 0.77, radius, 0.11, 40), m.ivory, 0, 0, -0.01).rotation.x = Math.PI / 2;
  part(head, drum(radius * 0.96, radius * 0.96, 0.027, 40), m.chrome, 0, 0, 0.055).rotation.x = Math.PI / 2;
  const face = sign(head, radius * 2, radius * 2, (pen, w, h) => {
    pen.save();
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.455, 0, Math.PI * 2);
    pen.clip();
    lens(pen, w, h);
    pen.restore();
  }, { z: 0.072, transparent: true, ppm: 250 });
  face.name = 'surgical-lamp-lens';
}

function signal(pen, w, h, title, phase = 0) {
  const wash = pen.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, '#14303C');
  wash.addColorStop(1, '#286270');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  for (let i = 1; i < 10; i += 1) {
    pen.fillStyle = '#53809044';
    pen.fillRect(w * 0.1, h * (0.22 + i * 0.062), w * 0.76, 1);
    pen.fillRect(w * (0.12 + i * 0.078), h * 0.24, 1, h * 0.57);
  }
  text(pen, title, w * 0.07, h * 0.17, { font: fitFont(pen, title, w * 0.78, Math.round(h * 0.13), FACE, 700, 1), color: '#CBF4F3', track: '1px' });
  for (let row = 0; row < 2; row += 1) {
    pen.beginPath();
    for (let i = 0; i <= 100; i += 1) {
      const x = w * (0.1 + i * 0.0078);
      const pick = (i + phase * 12 + row * 7) % 27;
      const peak = Math.max(0, 1 - Math.abs(pick - 15) / 2.3);
      const y = h * (0.50 + row * 0.21 - 0.18 * peak + 0.032 * Math.sin(i * 0.51 + row));
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.strokeStyle = row ? '#80BBD2' : '#9AF4E0';
    pen.lineWidth = Math.max(1, h * 0.014);
    pen.stroke();
  }
}

// The wall equipment is built facing into the treatment floor, with luminous slots set in metal.
function diagnostic(room, own, m) {
  const { u, y, v, w, h } = DIAGNOSTIC;
  const wall = new THREE.Group();
  wall.name = 'sickbay-diagnostic-wall';
  wall.position.set(u, y, v);
  wall.rotation.y = -Math.PI / 2;
  room.add(wall);
  const p = heaped(wall);
  p.box(m.ceiling, w + 0.79, h + 0.43, 0.039, [0, -0.02, -0.015]);
  p.put(m.walnut, () => roundSolid(w + 0.14, h + 0.14, 0.06, 0.10), [0, 0, 0]);
  p.put(m.chrome, () => roundSolid(w, h, 0.065, 0.09), [0, 0, 0.03]);
  p.put(m.navy, () => roundSolid(w - 0.07, h - 0.07, 0.025, 0.075), [0, 0, 0.068]);
  for (const [cy, wide, tall] of [[0.36, 1.42, 0.32], [-0.12, 1.42, 0.60]]) {
    p.put(m.chrome, () => roundSolid(wide + 0.10, tall + 0.07, 0.032, 0.075), [0, cy, 0.091]);
    p.put(m.graphite, () => roundSolid(wide + 0.04, tall + 0.035, 0.034, 0.06), [0, cy, 0.114]);
  }
  sign(wall, 1.36, 0.26, (pen, pw, ph) => signal(pen, pw, ph, 'MED03 · TELEMETRY'), { y: 0.36, z: 0.135, ppm: 380 });
  own.scanner = board(wall, 1.36, 0.54, viewer, { y: -0.12, z: 0.135, ppm: 390 });
  own.scanner.name = 'sickbay-scanner';

  for (const k of [-1, 1]) {
    p.put(m.chrome, () => roundSolid(0.66, 0.88, 0.057, 0.095), [k * 1.16, -0.07, 0.115]);
    p.put(m.graphite, () => roundSolid(0.61, 0.81, 0.023, 0.075), [k * 1.16, -0.07, 0.118]);
    for (let j = 0; j < 6; j += 1) {
      const cy = 0.25 - j * 0.13;
      p.box(m.navy, 0.55, 0.075, 0.026, [k * 1.16, cy, 0.143]);
      for (const edge of [-1, 1]) p.box(m.graphite, 0.55, 0.012, 0.067, [k * 1.16, cy + edge * 0.049, 0.162]);
      p.box(m.chrome, 0.24, 0.016, 0.031, [k * 1.27, cy + 0.029, 0.179]);
      for (const dx of [-0.18, -0.068]) {
        const x = k * (1.16 + dx);
        p.put(m.chrome, () => turned([[0.041, 0], [0.041, 0.018], [0.035, 0.023], [0.021, 0.008]], 18), [x, cy, 0.168], [Math.PI / 2, 0, 0]);
        const light = (j + (dx === -0.18 ? 0 : 2)) % 4 ? m.amber : m.red;
        p.cyl(light, 0.021, 0.024, 0.011, [x, cy, 0.175], [Math.PI / 2, 0, 0], 10);
        if (j % 2 === 0) glow(wall, light === m.amber ? '#FFC184' : '#FA6249', 0.19, x, cy, 0.200, 0.43);
      }
    }
    for (let j = 0; j < 4; j += 1) p.box(j % 2 ? m.teal : m.navy, 0.082, 0.033, 0.024, [k * 0.79, 0.28 - 0.17 * j, 0.10]);
  }
  for (let j = 0; j < 5; j += 1) {
    for (const [x, width] of [[-1.01, 0.98], [0, 0.91], [1.01, 0.98]]) {
      p.box(m.graphite, width + 0.04, 0.038, 0.03, [x, 0.77 - j * 0.037, 0.097]);
      p.box(j < 4 ? m.white : m.teal, width, 0.014, 0.018, [x, 0.77 - j * 0.037, 0.118]);
    }
    p.box(m.white, 0.70, 0.014, 0.021, [0, -0.54 - j * 0.042, 0.114]);
  }
  for (const [dy, pitch, label] of [[0.48, -0.12, 'VITALS'], [-0.20, 0.06, 'RESPIRATION']]) {
    const monitor = new THREE.Group();
    monitor.position.set(-1.56, dy, 0.49);
    monitor.rotation.set(pitch, 0.13, 0.055);
    wall.add(monitor);
    const housing = heaped(monitor);
    housing.put(m.ivory, () => roundSolid(0.61, 0.43, 0.12, 0.045), [0, 0, 0]);
    housing.put(m.graphite, () => roundSolid(0.55, 0.36, 0.09, 0.031), [0, 0.015, 0.03]);
    housing.done();
    sign(monitor, 0.51, 0.32, (pen, pw, ph) => signal(pen, pw, ph, label, dy), { y: 0.016, z: 0.077, ppm: 360 });
  }
  p.rod(m.chrome, [-1.63, -0.46, 0.36], [-1.63, 1.05, 0.36], 0.035);
  p.rod(m.chrome, [-1.63, 1.05, 0.36], [-1.63, 1.16, 0], 0.035);
  treatmentLamp(wall, p, m, [[1.58, 0.95, 0.18], [0.85, 1.08, 0.22], [0.39, 1.05, 0.47], [0.11, 1.01, 0.55]], 0.25, [0.45, 0, 0]);
  p.box(m.chrome, 0.44, 0.07, 0.21, [1.54, -0.69, 0.20]);
  p.box(m.navy, 0.42, 0.03, 0.19, [1.54, -0.65, 0.20]);
  for (let i = 0; i < 5; i += 1) {
    const x = 1.4 + i * 0.069;
    const height = 0.12 + (i % 3) * 0.04;
    p.cyl(i % 2 ? m.chrome : m.navy, 0.025, 0.027, height, [x, -0.635 + height / 2, 0.20], [0, 0, 0], 8);
    p.cyl(i % 2 ? m.navy : m.chrome, 0.026, 0.026, 0.023, [x, -0.635 + height, 0.20], [0, 0, 0], 8);
  }
  p.done();
}

function cabinets(p, m, u, width, v, rows) {
  p.box(m.walnut, width, rows * 0.31 + 0.07, 0.40, [u, (rows * 0.31 + 0.07) / 2, v]);
  for (let i = 0; i < rows; i += 1) {
    const y = 0.18 + i * 0.31;
    p.box(i < 2 ? m.walnut : m.navy, width - 0.075, 0.265, 0.042, [u, y, v - 0.208]);
    p.box(m.chrome, Math.min(width * 0.57, 0.57), 0.031, 0.042, [u, y + 0.016, v - 0.248]);
  }
}

function examination(room, own, m) {
  const p = heaped(room);
  biobed(p, m, 0, 1.25);
  sign(room, 0.48, 0.09, keys(7, 2, 9, '#213340'), { y: 0.748, z: 0.16, ry: Math.PI, rx: 0.17, ppm: 360 });
  for (const s of [-1, 1]) p.rod(m.chrome, [s * 0.43, 0.89, 0.22], [s * 0.43, 0.89, 2.18], 0.019);
  const frame = new THREE.Group();
  frame.position.set(0, 0, FRAME.shut);
  room.add(frame);
  const scanner = heaped(frame);
  const arch = (r, length) => new THREE.CylinderGeometry(r, r, length, 40, 1, true, Math.PI / 2, Math.PI);
  scanner.put(m.hood, arch(0.48, 0.24), [0, 1.10, 0], [Math.PI / 2, 0, 0]);
  scanner.put(m.curtain, arch(0.466, 0.20), [0, 1.10, 0], [Math.PI / 2, 0, 0]);
  for (const k of [-1, 1]) scanner.box(m.chrome, 0.055, 0.22, 0.16, [k * 0.47, 1.0, 0]);
  const frameLamps = basic('#77DCF5');
  for (const x of [-0.23, 0, 0.23]) scanner.box(frameLamps, 0.078, 0.018, 0.089, [x, 1.54, 0]);
  scanner.done();
  own.frame = frame;
  own.frameLamps = frameLamps;
  hitBox(frame, 'sickbay-frame', 0.78, 0.61, 0.21, 0, 1.29, 0);
  hitBox(room, 'sickbay-table', 0.79, 0.21, 0.66, 0, 0.89, 1.97);

  cabinets(p, m, 0, 4.7, 3.75, 3);
  p.put(m.ivory, () => roundSolid(4.7, 0.54, 0.06, 0.12), [0, 0.99, 3.70], [-Math.PI / 2, 0, 0]);
  p.put(m.navy, () => roundSolid(0.51, 0.34, 0.028, 0.045), [-0.95, 1.035, 3.70], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i += 1) p.rod(m.chrome, [-1.10 + i * 0.10, 1.065, 3.58], [-1.10 + i * 0.10, 1.065, 3.82], 0.013);
  p.box(m.navy, 3.95, 1.06, 0.038, [0, 1.76, V[1] - 0.028]);
  for (const y of [1.28, 1.63, 1.99, 2.25]) {
    p.box(m.chrome, 3.96, 0.054, 0.25, [0, y, V[1] - 0.15]);
    p.box(m.white, 3.76, 0.018, 0.024, [0, y - 0.028, V[1] - 0.22]);
  }
  for (let i = 0; i < 12; i += 1) {
    const x = -1.75 + i * 0.30;
    const height = 0.11 + 0.09 * hash(i + 40);
    const y = 1.31 + i % 2 * 0.35;
    p.cyl(i % 3 ? m.chrome : m.navy, 0.033, 0.043, height, [x, y + height / 2, 3.80], [0, 0, 0], 8);
    p.cyl(m.ivory, 0.029, 0.034, 0.031, [x, y + height, 3.80], [0, 0, 0], 8);
  }
  // A low equipment cart stays within the original cabinet footprint beside the aisle.
  const cart = EXAM[0] + 0.34;
  p.put(m.ivory, () => roundSolid(0.71, 0.73, 1.18, 0.08), [cart, 0.59, 1.70]);
  p.box(m.navy, 0.65, 0.07, 1.10, [cart, 0.20, 1.70]);
  for (const k of [-1, 1]) {
    for (const v of [1.27, 2.13]) {
      p.box(m.chrome, 0.066, 0.12, 0.070, [cart + k * 0.25, 0.15, v]);
      p.cyl(m.graphite, 0.072, 0.072, 0.058, [cart + k * 0.25, 0.077, v], [0, 0, Math.PI / 2], 10);
    }
  }
  p.put(m.chrome, () => roundSolid(0.73, 1.20, 0.035, 0.08), [cart, 0.956, 1.70], [-Math.PI / 2, 0, 0]);
  p.box(m.navy, 0.023, 0.29, 0.82, [cart - 0.358, 0.63, 1.70]);
  sign(room, 0.72, 0.20, (pen, w, h) => signal(pen, w, h, 'MOBILE DIAGNOSTICS'), { x: cart - 0.373, y: 0.63, z: 1.70, ry: -Math.PI / 2, ppm: 315 });
  for (let i = 0; i < 3; i += 1) {
    p.box(m.navy, 0.05, 0.15, 1.01, [EXAM[0] + 0.71, 0.39 + i * 0.19, 1.70]);
    p.box(m.chrome, 0.065, 0.022, 0.55, [EXAM[0] + 0.74, 0.39 + i * 0.19, 1.70]);
  }
  sign(room, 0.52, 0.82, (pen, w, h) => signal(pen, w, h, 'EQUIPMENT'), { x: EXAM[0] + 0.34, y: 0.986, z: 1.70, rx: -Math.PI / 2, ppm: 250 });
  diagnostic(room, own, m);
  own.lamp = glow(room, '#DCF8FF', 0.7, DIAGNOSTIC.u - 0.67, 2.63, DIAGNOSTIC.v - 0.18, 0.30);
  sign(room, 1.48, 0.19, placard('SICKBAY'), { x: 0, y: DOOR.high + 0.32, z: V[0] - 0.10, ry: Math.PI, ppm: 350 });
  const hypo = findable(room, 'find:sickbay-hypospray', [0.35, 1.028, 3.56], [0.24, 0.12, 0.16], Math.PI / 2);
  cyl(hypo, 0.022, 0.022, 0.14, m.chrome, 0, 0.03, 0, 10, false).rotation.z = Math.PI / 2;
  cyl(hypo, 0.01, 0.016, 0.04, m.chrome, -0.09, 0.03, 0, 8, false).rotation.z = Math.PI / 2;
  cyl(hypo, 0.016, 0.016, 0.05, m.teal, 0.095, 0.03, 0, 8, false).rotation.z = Math.PI / 2;
  own.hiss = box(hypo, 0.012, 0.012, 0.012, m.white, -0.115, 0.03, 0, false);
  own.hiss.visible = false;
  p.done();
}

// A small triangle, pointing in +x, for the pointers on the readouts' scales.
const TRIANGLE = (() => {
  const arrow = new THREE.Shape();
  arrow.moveTo(0.06, 0);
  arrow.lineTo(0, 0.03);
  arrow.lineTo(0, -0.03);
  arrow.lineTo(0.06, 0);
  return new THREE.ShapeGeometry(arrow);
})();

function curtain(p, m, u, length, fraction) {
  const high = TALL - 0.14;
  const top = high - 0.08;
  const start = V[1] - 0.18;
  const drawn = length * fraction;
  const cloth = new THREE.PlaneGeometry(drawn, top - 0.45, 96, 4);
  const points = cloth.attributes.position;
  for (let i = 0; i < points.count; i += 1) {
    const across = points.getX(i) / drawn + 0.5;
    const down = 0.5 - points.getY(i) / (top - 0.45);
    const wave = across * Math.PI * 16;
    const fold = Math.sin(wave + down * 0.17) * (0.037 + down * 0.017);
    points.setXYZ(i, fold, points.getY(i) + down ** 3 * 0.025 * Math.cos(wave), -across * drawn);
  }
  cloth.computeVertexNormals();
  p.put(m.curtain, cloth, [u, (top + 0.45) / 2, start]);
  p.rod(m.chrome, [u, high, start], [u, high, start - length], 0.024);
  for (let i = 0; i < 7; i += 1) p.rod(m.chrome, [u, high, start - drawn * (i + 0.5) / 7], [u, top, start - drawn * (i + 0.5) / 7], 0.014);
}

// Four suspended monitors keep the existing live session bars, pulse lamps and context pointers.
function bedMonitor(room, m, u, i) {
  const y = PANEL.y + 0.15;
  const screen = new THREE.Group();
  screen.position.set(u, y, 3.62);
  screen.rotation.set(0, Math.PI, 0);
  room.add(screen);
  const housing = heaped(screen);
  housing.put(m.ivory, () => roundSolid(PANEL.w + 0.14, PANEL.h + 0.15, 0.12, 0.055), [0, 0, 0]);
  housing.put(m.navy, () => roundSolid(PANEL.w + 0.032, PANEL.h + 0.025, 0.025, 0.035), [0, 0, 0.066]);
  housing.rod(m.chrome, [0.46, PANEL.h / 2 + 0.06, -0.03], [0.46, TALL - y, -0.03], 0.028);
  housing.done();
  const face = board(screen, PANEL.w, PANEL.h, readout(null, '', `BED ${i + 1}`), { z: 0.081, ppm: 340 });
  face.name = `sickbay-readout-${i + 1}`;
  const bars = [];
  const marks = [];
  const tint = basic(HUE.idle);
  const foot = (0.5 - 0.82) * PANEL.h;
  for (let k = 0; k < BARS; k += 1) {
    const x = (0.095 + k * 0.105 - 0.5) * PANEL.w;
    const g = new THREE.BoxGeometry(PANEL.w * 0.07, 1, 0.01);
    g.translate(0, 0.5, 0);
    const bar = new THREE.Mesh(g, tint);
    bar.position.set(x, foot, 0.095);
    bar.scale.y = 0.001;
    screen.add(bar);
    bars.push(bar);
    const mark = new THREE.Mesh(TRIANGLE, basic('#E5F7FF', { side: THREE.DoubleSide }));
    mark.position.set(x + PANEL.w * 0.049, foot, 0.103);
    mark.rotation.y = Math.PI;
    mark.scale.setScalar(0.42);
    screen.add(mark);
    marks.push(mark);
  }
  const pulse = [0, 1, 2].map((k) => box(screen, 0.065, 0.023, 0.018, basic('#3A1410'), (k - 1) * 0.1, PANEL.h / 2 + 0.039, 0.073, false));
  const pointer = new THREE.Mesh(TRIANGLE, m.white);
  pointer.position.set((0.697 - 0.5) * PANEL.w - 0.065, foot, 0.103);
  screen.add(pointer);
  return { face, bars, marks, pulse, tint, pointer, foot, span: 0.52 * PANEL.h, level: 0, aim: 0, entry: null };
}

function swivel(p, m, u, v, turn) {
  p.cyl(m.chrome, 0.25, 0.28, 0.05, [u, 0.033, v], [0, 0, 0], 16);
  p.cyl(m.chrome, 0.039, 0.052, 0.42, [u, 0.24, v]);
  p.put(m.ivory, () => roundSolid(0.57, 0.54, 0.105, 0.10, 0.03), [u, 0.47, v], [-Math.PI / 2, 0, 0]);
  p.put(m.linen, () => roundSolid(0.46, 0.46, 0.075, 0.09, 0.027), [u, 0.53, v], [-Math.PI / 2, 0, 0]);
  p.put(m.ivory, () => roundSolid(0.55, 0.47, 0.11, 0.10, 0.035), [u, 0.72, v + turn * 0.24], [-turn * 0.13, 0, 0]);
}

function ward(room, own, m) {
  const p = heaped(room);
  own.beds = BEDS.map((u, i) => {
    const v = 2.81;
    p.box(m.walnut, 1.61, 2.82, 0.075, [u, 1.41, 3.96]);
    p.box(m.navy, 1.42, 1.65, 0.035, [u, 1.81, 3.914]);
    p.box(m.chrome, 0.035, 1.22, 0.025, [u + 0.735, 1.78, 3.898]);
    p.box(m.white, 0.014, 1.08, 0.018, [u + 0.735, 1.78, 3.882]);
    p.box(m.graphite, 0.51, 0.069, 0.084, [u - 0.34, 2.57, 3.864]);
    p.box(m.amber, 0.42, 0.020, 0.018, [u - 0.34, 2.553, 3.809]);
    const spill = glow(room, '#FFBB88', 0.63, u - 0.34, 2.39, 3.805, 0.34);
    spill.scale.set(0.76, 0.40, 1);
    biobed(p, m, u, v, i % 2 ? 0.03 : 0.21);
    sign(room, 0.48, 0.09, keys(i + 10, 2, 9, '#213340'), { x: u, y: 0.742, z: v - 1.09, ry: Math.PI, rx: 0.17, ppm: 300 });
    hitBox(room, `sickbay-bed-${i + 1}-lie`, 0.8, 0.29, 1.96, u, 0.85, v);
    if (i % 2 === 0) {
      const mount = u - 0.68;
      treatmentLamp(room, p, m, [[mount, 0.06, 3.54], [mount, 2.52, 3.54], [mount + 0.14, 2.52, 2.79], [u + 0.09, 2.25, 2.58]], 0.215, [0.47, Math.PI, 0.16]);
    }
    return bedMonitor(room, m, u, i);
  });
  for (const [i, fraction] of [[0, 0.61], [1, 0.32], [2, 0.57]]) curtain(p, m, (BEDS[i] + BEDS[i + 1]) / 2, 2.05, fraction);

  for (const u of [-8.6, -7.25, -5.9]) {
    const cabinet = new THREE.Group();
    cabinet.rotation.y = Math.PI;
    cabinet.position.set(u, 0, -3.72);
    room.add(cabinet);
    const join = heaped(cabinet);
    cabinets(join, m, 0, 1.24, 0, 6);
    join.box(m.graphite, 0.95, 0.08, 0.108, [0, 1.98, -0.263]);
    join.box(m.amber, 0.82, 0.024, 0.014, [0, 1.968, -0.32]);
    const spill = glow(cabinet, '#FFC696', 0.86, 0, 1.845, -0.347, 0.29);
    spill.scale.y = 0.43;
    join.done();
  }
  for (const u of [-9.05, -8.63, -8.21]) p.cyl(m.amber, 0.064, 0.064, 0.027, [u, 2.53, V[0] + 0.11], [Math.PI / 2, 0, 0], 14);

  // The low, pale console at the edge of the ward faces its swivel seat and the treatment aisle.
  p.put(m.ivory, () => roundSolid(1.44, 0.74, 0.36, 0.14), [-3.65, 0.43, -3.71]);
  p.put(m.chrome, () => roundSolid(1.53, 0.56, 0.039, 0.12), [-3.65, 0.81, -3.63], [-Math.PI / 2, 0, 0]);
  p.put(m.graphite, () => roundSolid(1.30, 0.44, 0.031, 0.11), [-3.65, 0.842, -3.63], [-Math.PI / 2, 0, 0]);
  sign(room, 1.16, 0.30, (pen, w, h) => signal(pen, w, h, 'WARD CONTROL'), { x: -3.65, y: 0.86, z: -3.63, rx: -Math.PI / 2, ppm: 325 });
  swivel(p, m, -3.68, -2.83, 1);
  p.box(m.navy, 0.055, 0.62, 2.15, [WARD[0] + 0.04, 1.76, -1.54]);
  sign(room, 2.02, 0.49, keys(17, 4, 16, '#1D3140'), { x: WARD[0] + 0.071, y: 1.76, z: -1.54, ry: Math.PI / 2, ppm: 200 });
  p.box(m.walnut, 0.095, 2.65, 2.94, [WARD[0] + 0.05, 1.42, 1.96]);
  for (const v of [1.26, 2.68]) {
    p.box(m.navy, 0.065, 2.12, 1.24, [WARD[0] + 0.116, 1.37, v]);
    p.box(m.chrome, 0.025, 2.04, 0.035, [WARD[0] + 0.16, 1.37, v - 0.56]);
    p.box(m.white, 0.017, 0.30, 0.022, [WARD[0] + 0.18, 1.79, v - 0.56]);
    p.box(m.chrome, 0.042, 0.034, 0.48, [WARD[0] + 0.16, 0.94, v]);
  }
  own.sweep = box(room, 0.01, 0.46, 0.03, basic('#83F3C9'), WARD[0] + 0.081, 1.76, -1.54, false);
  own.sweep.visible = false;
  p.done();
}

// The doctor's office: the desk with its viewer, his chair behind it and one before it, the
// shelves on the wall behind him with their bottles, and a picture on the end wall.
function office(room, own, m) {
  const heap = heaped(room);
  const top = m.navy;
  const side = m.ivory;
  const shelf = m.chrome;
  const u = 4.6;
  heap.box(top, 2.2, 0.06, 0.95, [u, 0.76, 0.95], [0, 0, 0], 0.02);
  for (const s of [-1, 1]) heap.box(side, 0.08, 0.73, 0.85, [u + s * 1.0, 0.365, 0.95]);
  heap.box(side, 1.9, 0.5, 0.05, [u, 0.45, 1.35]);
  // The chair for whoever comes to see him, and the doctor's own, which can be sat in.
  const chair = new THREE.Group();
  chair.name = 'sickbay-chair';
  chair.position.set(u, 0, 2.0);
  room.add(chair);
  for (const [group, v, back] of [[room, -0.25, -0.26], [chair, 0, 0.26]]) {
    const x = group === room ? u : 0;
    const sit = heaped(group);
    swivel(sit, m, x, v, Math.sign(back));
    sit.done();
  }
  // Shelves on the outer wall, with bottles and jars along them.
  for (const y of [1.0, 1.45, 1.9]) heap.box(shelf, 3.4, 0.04, 0.32, [u, y, V[1] - 0.18]);
  heap.done();
  const jars = heaped(room);
  for (let i = 0; i < 18; i += 1) {
    const row = i % 3;
    const x = u - 1.5 + (i / 18) * 3.1 + hash(i) * 0.08;
    const h = 0.14 + hash(i + 40) * 0.16;
    // A shouldered bottle with a stopper.
    jars.put(m.bottles[Math.floor(hash(i + 7) * 3)], () => turned([[0, 0], [0.045, 0], [0.05, 0.005], [0.05, h * 0.6], [0.045, h * 0.69], [0.02, h * 0.79], [0.018, h * 0.87], [0.026, h * 0.88], [0.026, h * 0.98], [0.022, h], [0, h]], 16), [x, 1.02 + row * 0.45, V[1] - 0.18]);
  }
  jars.done();
  // The viewer on the desk, which shows every session.
  const screen = new THREE.Group();
  screen.name = 'sickbay-viewer';
  screen.position.set(u - 0.65, 0.99, 1.15);
  screen.rotation.x = -0.2;
  room.add(screen);
  part(screen, eased(top, 0.46, 0.34, 0.08, 0.02), top, 0, 0, 0);
  own.desk = board(screen, 0.4, 0.28, deskSessions([], false), { z: 0.045, ppm: 600 });
  // His things: a lamp on the desk, his bag, a model of a molecule, a plant, and his diploma.
  const { brass, steel } = m;
  const things = heaped(room);
  things.cyl(brass, 0.08, 0.1, 0.03, [u + 0.75, 0.805, 1.2], [0, 0, 0], 12);
  things.cyl(brass, 0.012, 0.012, 0.36, [u + 0.75, 0.98, 1.2], [0, 0, 0], 6);
  things.cyl(m.shade, 0.13, 0.07, 0.12, [u + 0.75, 1.16, 1.15], [0.4, 0, 0], 12);
  things.box(m.satchel, 0.42, 0.24, 0.2, [u + 0.25, 0.91, 0.75], [0, 0, 0], 0.035);
  things.box(brass, 0.3, 0.02, 0.02, [u + 0.25, 1.04, 0.75]);
  for (let i = 0; i < 7; i += 1) things.cyl(i % 2 ? steel : brass, 0.03, 0.03, 0.06, [u - 0.1 + Math.cos(i * 0.9) * 0.08, 0.86 + i * 0.05, 1.2 + Math.sin(i * 0.9) * 0.08], [0, 0, 0], 8);
  things.cyl(m.pot, 0.16, 0.12, 0.34, [OFFICE[1] - 0.35, 0.17, V[1] - 0.45], [0, 0, 0], 12);
  for (let i = 0; i < 6; i += 1) things.box(m.leaf, 0.05, 0.5, 0.18, [OFFICE[1] - 0.35, 0.55, V[1] - 0.45], [0.35 * Math.cos(i), (i / 6) * Math.PI, 0.35 * Math.sin(i)]);
  things.box(brass, 0.56, 0.42, 0.03, [OFFICE[0] + 0.12, 1.75, 0.9], [0, Math.PI / 2, 0]);
  things.done();
  sign(room, 0.48, 0.34, placard('MEDICAL DEGREE', '#324752', '#E4E6DB'), { x: OFFICE[0] + 0.14, y: 1.75, z: 0.9, ry: Math.PI / 2, ppm: 300 });
  // Over the door to the examination room, his name plate; on the end wall, a chart.
  sign(room, 0.9, 0.16, placard("DOCTOR'S OFFICE"), { x: OFFICE[0] - 0.14, y: INNER.high + 0.29, z: INNER.v, ry: -Math.PI / 2, ppm: 320 });
  sign(room, 1.2, 0.9, viewer, { x: OFFICE[1] - 0.02, y: 1.7, z: 0.6, ry: -Math.PI / 2, ppm: 200 });
}

// Until the corridor is built: a lift panel on the transporter room's wall that brings the owner
// here, and one beside these doors that takes them back.
function standIn(zones, room) {
  const plate = std('#2C3238', { rough: 0.6 });
  const lamp = basic('#6FB0E8');
  const call = box(zones.transporter, 0.06, 0.5, 0.36, plate, STAND_IN.call[0], STAND_IN.call[1], STAND_IN.call[2], false);
  call.name = 'sickbay-standin-call';
  box(call, 0.02, 0.16, 0.16, lamp, -0.04, 0.08, 0, false);
  const back = box(room, 0.36, 0.5, 0.06, plate, -DOOR.wide / 2 - 0.55, 1.3, V[0] + 0.16, false);
  back.name = 'sickbay-standin-back';
  box(back, 0.16, 0.16, 0.02, lamp, 0, 0.08, 0.04, false);
}

export function build({ zones, mats }) {
  const zone = zones.sickbay;
  const room = new THREE.Group();
  room.position.set(C[0], Y, C[1]);
  room.rotation.y = BEARING;
  zone.add(room);
  const own = { key: null, last: null };
  const m = finish(mats.kelvin);
  const areas = ['ward', 'exam', 'office'].map((name) => {
    const area = new THREE.Group();
    area.name = `sickbay-${name}-detail`;
    room.add(area);
    return area;
  });
  const [wardArea, examArea, officeArea] = areas;
  shell(areas, m);
  doors(examArea, own, m);
  examination(examArea, own, m);
  ward(wardArea, own, m);
  office(officeArea, own, m);
  if (ALONE) standIn(zones, room);
  const lamps = [WARD, EXAM, OFFICE].map(([u0, u1], i) => {
    const lamp = new THREE.PointLight(i === 1 ? '#DFF2F1' : '#FFE5C4', i === 0 ? 18 : 12, i < 2 ? 5.5 : 7.0, 1.3);
    lamp.position.set((u0 + u1) / 2, TALL - 0.70, i < 2 ? 1.95 : -0.5);
    areas[i].add(lamp);
    return lamp;
  });
  own.alert = alarm(lamps);
  alertPanel(examArea, own.alert, 0.9, 0.08, 0, DOOR.high + 0.6, V[0] + 0.12);
  alertPanel(wardArea, own.alert, 0.6, 0.08, WARD[0] + 0.15, 2.58, -1.54, Math.PI / 2);
  zone.add(new THREE.HemisphereLight('#DCE8F0', '#8A7D70', 0.74));
  worn(zone, own, m);
  return own;
}

// Sickbay is kept clean: hardly any grime and no chipped paint, but every surface has the grain of
// what it is made of, from the photographed sets (wear.js SETS), laid a little stronger than life so
// that it shows from across the room. Screens, lamps and light bars are left as they are.
function worn(zone, own, m) {
  const ship = 'enterprise-sickbay';
  palette(ship, {
    sky: new THREE.Color('#C9DADF').multiplyScalar(0.2),
    ground: new THREE.Color('#8E8478').multiplyScalar(0.14),
    ahead: new THREE.Color('#9FC8D0').multiplyScalar(0.2),
  });
  // What its polished floor and metal mirror: a dark ceiling crossed by white light bars over pale
  // walls, with the lit screens at eye height.
  surroundings(ship, mirrorRoom({
    ceiling: [0.05, 0.06, 0.065], floor: [0.05, 0.05, 0.045], walls: [0.2, 0.21, 0.2], bays: 6,
    lamps: [[[5, 5.4, 5.6], 0.9, 8, 0.005], [[4, 4.4, 4.6], 0.45, 12, 0.002], [[0.5, 1.6, 1.8], 0.1, 9, 0.006]],
  }));
  const base = { ship, room: ship, ahead: 0, tint: '#F6FAF8', dirt: '#4A4A44', scale: 1.6, grime: 0.08, chips: 0, relief: 0.05, contrast: 1.1, mirror: 0.3, spread: 0.04 };
  const enamel = { set: 'plastic', setScale: 0.6, setStrength: [1.6, 3.5, 3], mirror: 0.6 };
  const brushed = { set: 'metal', setScale: 0.3, setStrength: [1.2, 2, 1.2] };
  const hide = { set: 'leather', setScale: 0.7, setStrength: [1.4, 11, 4], mirror: 0.6 };
  const cloth = { set: 'suede', setScale: 0.4, setStrength: [0.35, 9, 1], mirror: 0 };
  const boards = { set: 'veneer', setScale: 0.7, setStrength: [5, 1.2, 2], mirror: 0.6 };
  const tuned = {
    floor: { set: 'rubber', setScale: 1.2, setStrength: [0.7, 3, 1.5], grime: 0.2, mirror: 0.8 },
    textile: { set: 'carpet', setScale: 0.7, setStrength: [0.8, 3, 1], mirror: 0 },
    ivory: enamel,
    hood: enamel,
    wall: { ...enamel, setScale: 0.8, setStrength: [1.3, 4, 3], mirror: 0.3 },
    ceiling: { ...enamel, setStrength: [0.8, 1.5, 0.5], mirror: 0.1, fill: 2 },
    navy: { ...brushed, setScale: 0.5, setStrength: [1.5, 2.5, 0.9], mirror: 0.6 },
    graphite: { ...brushed, mirror: 0.4 },
    chrome: { ...brushed, mirror: 1.3 },
    steel: { ...brushed, mirror: 1.3 },
    brass: { ...brushed, mirror: 1.3 },
    walnut: boards,
    cushion: hide,
    satchel: { ...hide, setScale: 0.3 },
    linen: cloth,
    curtain: { ...cloth, setScale: 0.45 },
  };
  for (const [name, how] of Object.entries(tuned)) wear(m[name], { ...base, ...how });
  for (const material of [...m.bottles, m.shade, m.pot, m.leaf]) wear(material, { ...base, mirror: 0.7 });
  // Neither what moves nor the unseen boxes for pointing take part in the shade.
  const skip = [own.frame, own.sweep, own.hiss, ...own.doors.flatMap(({ leaves }) => leaves)];
  for (const bed of own.beds) skip.push(...bed.bars, ...bed.marks, ...bed.pulse, bed.pointer);
  zone.traverse((o) => { if (o.isMesh && o.material.visible === false) skip.push(o); });
  // Softer than the other rooms': pale walls would draw a full shade as black lines in the corners.
  occlude(zone, { skip, strength: 0.4, spread: 0.55, floor: 0.35, direct: 0.6 });
}

///////////////
// Controls
///////////////

const seat = point(4.6, Y + 1.15, 1.68);
const across = point(4.6, Y + 1.3, -3.6);

export const controls = [
  ...[1, 2, 3, 4].map((n) => ({
    id: `sickbay-bed-${n}`,
    part: `sickbay-readout-${n}`,
    kind: 'screen',
    act: 'sessions',
    label: `Biobed ${n}: every session`,
    seconds: 0.4,
  })),
  ...[1, 2, 3, 4].map((n) => {
    const u = BEDS[n - 1];
    const v = V[1] - 0.42;
    return {
      id: `sickbay-bed-${n}-lie`,
      part: `sickbay-bed-${n}-lie`,
      kind: 'seat',
      act: 'sit',
      label: `Biobed ${n}: lie down`,
      seat: { eye: point(u, Y + 1.0, v), look: point(u, Y + 2.2, V[1] - 3.2), stand: point(u, Y, V[1] - 2.7) },
    };
  }),
  { id: 'sickbay-viewer', part: 'sickbay-viewer', kind: 'screen', act: 'sessions', label: "Doctor's viewer: every session", seconds: 0.4 },
  {
    id: 'sickbay-frame',
    part: 'sickbay-frame',
    kind: 'lever',
    label: 'Surgical frame: draw it back, or close it over the table',
    seconds: 1.4,
    move: (p, own, state) => {
      if (!own?.frame) return;
      const back = state?.on ? ease(p) : 1 - ease(p);
      own.frame.position.z = FRAME.shut + (FRAME.back - FRAME.shut) * back;
      own.frameLamps.color.set(back < 0.05 ? '#6DD3E8' : '#24343A');
    },
  },
  {
    id: 'sickbay-table',
    part: 'sickbay-table',
    kind: 'seat',
    act: 'sit',
    label: 'Examination table: lie down',
    seat: { eye: point(0, Y + 1.25, 2.1), look: point(0, Y + 2.5, 0.1), stand: point(1.3, Y, 1.25) },
  },
  {
    id: 'sickbay-scan',
    part: 'sickbay-scanner',
    kind: 'screen',
    label: 'Medical viewer: scan',
    seconds: 2.6,
    move: (p, own) => {
      own?.scanner?.userData.redraw((pen, w, h) => viewer(pen, w, h, p < 1 ? p : -1));
    },
  },
  {
    id: 'sickbay-hypospray',
    part: 'find:sickbay-hypospray',
    kind: 'find',
    label: 'Hypospray: a quick hiss, and it is done',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.hiss) return;
      own.hiss.visible = p > 0.15 && p < 0.65;
      own.hiss.scale.setScalar(1 + 5 * p);
      if (p >= 1) found('hypospray');
    },
  },
  { id: 'sickbay-chair', part: 'sickbay-chair', kind: 'seat', act: 'sit', label: "Doctor's chair: sit", seat: { eye: seat, look: across, stand: point(OFFICE[0] + 0.9, Y, 2.2) } },
  ...(ALONE ? [
    {
      id: 'sickbay-standin-in',
      part: 'sickbay-standin-call',
      kind: 'panel',
      act: 'go',
      label: 'Lift to sickbay (until the corridor is built)',
      to: { at: SPAWN, facing: IN, seconds: 1.4, how: 'dip' },
    },
    {
      id: 'sickbay-standin-out',
      part: 'sickbay-standin-back',
      kind: 'panel',
      act: 'go',
      label: 'Lift to the transporter room (until the corridor is built)',
      to: { at: STAND_IN.back, facing: Math.PI, seconds: 1.4, how: 'dip' },
    },
  ] : []),
];

///////////////
// Every frame
///////////////

const ease = (p) => p * p * (3 - 2 * p);

// The sessions on the beds, most urgent first, each with its number in the page's list.
const ranked = (sessions) => sessions.map((entry, i) => ({ ...entry, n: i + 1 })).sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || a.n - b.n);

// How high each bar stands, 0 to 1, for a session in this state at time t: working sessions'
// bars rise and fall, one needing the owner holds them high and throbbing, a finished one holds
// them level, one standing by lets them settle low, and an unsure one leaves them low. Whatever
// the state, each bar wanders a little about its reading, as a live instrument's does.
function levels(status, t, i) {
  const wander = 0.035 * Math.sin(t * 0.9 + i * 1.7) + 0.02 * Math.sin(t * 2.3 + i * 0.6);
  if (status === 'working') return 0.45 + 0.35 * Math.sin(t * 2.4 + i * 1.3) * Math.sin(t * 0.7 + i * 0.4);
  if (status === 'blocked') return 0.85 + 0.12 * Math.sin(t * 5 + i * 0.5);
  if (status === 'done') return 0.62 + wander;
  if (status === 'idle') return 0.18 + 0.05 * Math.sin(t * 0.8 + i) + wander;
  return 0.1 + wander;
}

// The readouts are drawn again only when the sessions change; the bars and the pointers move
// every frame. The sliding doors open as the owner comes to them.
export function idle(t, own, drive = {}) {
  if (!own?.beds) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const sessions = drive.sessions ?? [];
  const key = JSON.stringify([!!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);
  if (key !== own.key) {
    own.key = key;
    const list = ranked(sessions);
    own.beds.forEach((bed, i) => {
      const entry = drive.empty ? null : list[i] ?? null;
      bed.entry = entry;
      const more = i === own.beds.length - 1 && list.length > own.beds.length ? ` · ${list.length - own.beds.length} MORE` : '';
      const tag = entry ? `BED ${i + 1} · SESSION ${entry.n}${more}` : `BED ${i + 1}`;
      const line = drive.empty ? 'No space yet: press Shift N' : !sessions.length && i === 0 ? 'NO SESSIONS IN THIS SPACE' : '';
      bed.face.userData.redraw(readout(entry, line, tag));
      bed.tint.color.set(entry ? HUE[entry.status] ?? HUE.unknown : '#2A3036');
      bed.aim = entry && Number.isFinite(entry.ctx) ? Math.max(0, Math.min(100, entry.ctx)) / 100 : 0;
    });
    own.desk?.userData.redraw(deskSessions(drive.empty ? [] : list, !!drive.empty));
  }
  own.beds.forEach((bed, n) => {
    const status = bed.entry?.status;
    bed.bars.forEach((bar, i) => {
      bar.scale.y = Math.max(0.001, (bed.entry ? Math.max(0.02, levels(status, t, i + n * 5)) : 0) * bed.span);
      bed.marks[i].position.y = bar.position.y + bar.scale.y;
      bed.marks[i].visible = !!bed.entry;
    });
    // The pulse: the lamps blink in turn, quick while it works, quicker and red while it needs the
    // owner, slow while it stands by.
    const rate = { working: 2.4, blocked: 4, done: 0.8, idle: 0.6, unknown: 0.3 }[status] ?? 0;
    const beat = bed.entry ? Math.floor(t * rate * 3) % 3 : -1;
    bed.pulse.forEach((lamp, k) => lamp.material.color.set(k === beat ? (status === 'blocked' ? '#FF3A24' : HUE[status] ?? HUE.unknown) : '#2A1A16'));
    bed.level += (bed.aim - bed.level) * Math.min(1, dt * 3);
    // The context pointer drifts a little about its reading, and shivers while the session works.
    const drift = 0.012 * Math.sin(t * 0.7 + n * 2.1) + 0.006 * Math.sin(t * 1.9 + n);
    const shiver = bed.entry && status === 'working' ? 0.008 * Math.sin(t * 9) : 0;
    bed.pointer.position.y = bed.foot + Math.max(0, Math.min(1, bed.level + drift)) * bed.span + shiver;
    bed.pointer.visible = !!bed.entry && Number.isFinite(bed.entry.ctx);
  });
  // The ward's monitor sweeps across while any bed holds a session.
  const watching = own.beds.some((bed) => bed.entry);
  own.sweep.visible = watching;
  if (watching) own.sweep.position.z = -2.51 + 1.94 * ((t * 0.35) % 1);
  // The doors.
  const feet = drive.feet;
  for (const door of own.doors) {
    const near = feet && Math.abs(feet.y - Y) < 1.5 && Math.hypot(feet.x - door.centre[0], feet.z - door.centre[2]) < 2.4;
    const step = dt / 0.35;
    door.open += Math.max(-step, Math.min(step, (near ? 1 : 0) - door.open));
    for (const leaf of door.leaves) {
      const shift = leaf.userData.side * (door.wide / 2) * ease(door.open);
      if (door.across) leaf.position.x = leaf.userData.home + shift;
      else leaf.position.z = leaf.userData.home + shift;
    }
  }
  own.lamp.material.opacity = 0.28 + 0.04 * Math.sin(t * 0.5);
  flash(own.alert, t, !!drive.cloister);
}
