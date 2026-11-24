// The vestibule: the room at the head of the lift (design.md, "vestibule"), after the E-3's door
// area and the head of its mission cabin (04, 33, 34), the shuttle's floor hatch (23) and the
// station's hatches (21, 22). The pad rises into a square hatch in the floor, edged in white
// fastened panels with blue Velcro squares; its lid, hinged on the port edge, stands open while
// the pad is up and swings shut over the hole once the pad has gone down past the floor. On the
// lid's inner face a small round window, a lever and a WARNING plate. A yellow grab hoop on the
// deck at the hatch's starboard-aft corner, a white step plate at its forward edge.
//
// On the starboard wall, two reading stations shoulder to shoulder (34): a square screen each in a
// light frame with green keypads beside it, a keyboard on a shelf that slides out from under the
// shared carpeted worktop, and a grey seat facing the wall. The aft one is the archivist's seat
// (plan.js ARCHIVIST). The screens page through the catalogue a record at a time, shelfmarks of
// VOL I to V. On the port wall the card catalogue: a steel cabinet of sixty drawers with brass
// pulls, two columns to each volume, a reading lamp and a mug on its top; one drawer pulls out on
// its cards. Cream lining with its fastener rows, two lines of round ceiling lamps (33), green and
// blue status lamps, placards, and aft the ring frame into the archive.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS        the vestibule; the ring frame into the archive
//   build({ zones })          builds into zones.vestibule and returns what idle moves
//   controls                  the archivist's seat; a drawer of the card catalogue
//   idle(t, own, drive, all)  the lid with the lift's pad, the keyboards, the screens, the lamps
//   cockpit(g, m, parts)      nothing outside
import { THREE, basic, text, fitFont, canvasTex, glow } from '../../../storyboard/rig.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, circle, square, lining, ringFrame, lamp, hitBox, redraw, titled, unit, hash, LAMPS, INK, FACE, VOLUMES } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, ARCHIVIST, F, AXIS, LINING, halfAt } from './plan.js';

export const AREAS = PLAN_AREAS.vestibule;
export const DOORWAYS = PLAN_DOORWAYS.vestibule;

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const round = (v) => Math.round(v * 1000) / 1000;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measurements
///////////////

const [PX, PZ] = LAYOUT.pad.at;                     // the pad's middle, and the hatch's
const PAD_R = LAYOUT.pad.r;
const HATCH = LAYOUT.hatch;
const ROOM = { z0: LAYOUT.frames[0], z1: LAYOUT.stair.z[0], half: 1.1, high: 2.3 };
// The hatch: the steel flange round the pad's hole out to the square opening, and the white
// fastened edging round that.
const EDGE = { inner: HATCH.half, outer: round(HATCH.half + 0.13), r0: HATCH.corner, r1: round(HATCH.corner + 0.12) };
// The lid on its hinge at the port edge, flush with the floor when shut; open, it stands a little
// past upright against its stop.
const LID = { hinge: HATCH.hinge, half: 0.8, corner: HATCH.corner, thick: 0.06, top: F + 0.012, window: 0.075, open: -PI / 2 - 0.05 };
// The reading stations: the lower cabinet's front with the keyboards' slot under the worktop, the
// carpeted worktop, the upper console's raked face with the screen in it, and its carpeted cap.
const ST = LAYOUT.stations;
const DESK = { front: ST.face, nose: round(ST.face + 0.07), face: round(ST.face - 0.15), rake: 0.08, top: ST.top, cap: round(F + 1.4), slot: round(F + 0.625), tray: round(F + 0.66), back: -1.62 };
const STATIONS = ST.seats.map(([x, z], i) => ({ n: i + 1, x, z, z0: round(z - 0.35), z1: round(z + 0.35) }));
const KEYS = { in: -1.21, out: -0.92 };             // the keyboard's shelf, tucked in and slid out
const SCREEN = { size: 0.4, at: 0.31 };             // the screen, and how far up the raked face its middle is
// The card catalogue: drawers between `low` and `high`, two columns to a volume, under a band of
// volume plates; one drawer (col, row) pulls out.
const CAT = { face: LAYOUT.catalogue.x[0], back: 1.5, z0: 7.15, z1: 8.18, top: LAYOUT.catalogue.top, low: round(F + 0.12), high: round(F + 0.94), cols: 10, rows: 6 };
const DRAWER = { col: 4, row: 2, travel: 0.3, deep: 0.4 };
const DW = (CAT.z1 - CAT.z0) / CAT.cols;
const DH = (CAT.high - CAT.low) / CAT.rows;
const LAMP_AT = { base: [1.27, CAT.top, 7.98], elbow: [1.34, CAT.top + 0.36, 7.86], head: [1.1, CAT.top + 0.44, 7.7] };
const MUG = [0.95, CAT.top, 7.42];

///////////////
// Small makers
///////////////

// The corners [x, z] of a square `half` either side of [cx, cz], its corners rounded to r, going round.
function rounded(half, r, [cx, cz] = [0, 0], steps = 4) {
  const points = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const [ox, oz] = [cx + sx * (half - r), cz + sz * (half - r)];
    const a0 = Math.atan2(sz, sx) - PI / 4;
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (PI / 2) * (i / steps);
      points.push([ox + r * Math.cos(a), oz + r * Math.sin(a)]);
    }
  }
  return points;
}

// Upright faces round a run of corners [x, z] from y0 to y1, facing away from [cx, cz] (or toward it).
function skirt(into, points, y0, y1, [cx, cz], inward = false) {
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const out = unit([(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz]);
    quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], inward ? out.map((k) => -k) : out);
  }
}

// One triangle facing `facing`, with a colour on its corners when the heap carries colours.
function tri(into, a, b, c, facing, colour = null) {
  let n = unit(cross(sub(b, a), sub(c, a)));
  const out = dot(n, facing) >= 0;
  if (!out) n = n.map((k) => -k);
  for (const p of out ? [a, b, c] : [a, c, b]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
    if (into.color) into.color.push(...colour);
  }
}

// A flat disc of radius r about c facing n; with r0, a ring from r0 out to r.
function disc(into, c, n, r, { r0 = 0, sides = 16, colour = null } = {}) {
  const k = unit(n);
  const a = unit(cross(k, Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const b = cross(k, a);
  const at = (rad, t) => [0, 1, 2].map((d) => c[d] + rad * (Math.cos(t) * a[d] + Math.sin(t) * b[d]));
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    if (r0 <= 0) {
      tri(into, c, at(r, t0), at(r, t1), k, colour);
    } else {
      tri(into, at(r0, t0), at(r, t0), at(r, t1), k, colour);
      tri(into, at(r0, t0), at(r, t1), at(r0, t1), k, colour);
    }
  }
}

// An open cone from a ring of radius r0 at `from` to one of r1 at `to`, facing out (or in).
function cone(into, from, to, r0, r1, { sides = 14, inward = false, colour = null } = {}) {
  const k = unit(sub(to, from));
  const a = unit(cross(k, Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const b = cross(k, a);
  const at = (c, r, t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * a[d] + Math.sin(t) * b[d]));
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const mid = (t0 + t1) / 2;
    const out = [0, 1, 2].map((d) => (inward ? -1 : 1) * (Math.cos(mid) * a[d] + Math.sin(mid) * b[d]));
    const [p, q, s, u] = [at(from, r0, t0), at(to, r1, t0), at(to, r1, t1), at(from, r0, t1)];
    tri(into, p, q, s, out, colour);
    tri(into, p, s, u, out, colour);
  }
}

// A heap whose corners carry their own colour: every lit lens of the room in one mesh.
function lensBin() {
  return { position: [], normal: [], uv: [], color: [] };
}
function lensMesh(parent, into, name) {
  const geometry = new THREE.BufferGeometry();
  for (const key of ['position', 'normal', 'color']) geometry.setAttribute(key, new THREE.Float32BufferAttribute(into[key], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
  made.name = name;
  parent.add(made);
  return made;
}
const rgb = (hex) => new THREE.Color(hex).toArray();

// A point on the lining at height y and along z, on the port (s = 1) or starboard (s = -1) side,
// stood off it by `off`: the point, the lining's inward normal, and the right and up of a viewer
// facing the wall.
function onWall(s, y, z, off = 0.004) {
  const x = s * halfAt(y);
  const n = unit([-x, AXIS - y, 0]);
  const u = [0, 0, s];
  return { c: add([x, y, z], n, off), n, u, v: cross(n, u) };
}

// Uvs laid again over the corners added to a heap since `from`: f(x, y, z) gives each [s, t]
// from 0 to 1 across the region [u0, v0, u1, v1] of a texture.
function remap(into, from, [u0, v0, u1, v1], f) {
  for (let i = from; i < into.uv.length / 2; i += 1) {
    const [s, t] = f(into.position[i * 3], into.position[i * 3 + 1], into.position[i * 3 + 2]);
    into.uv[i * 2] = u0 + s * (u1 - u0);
    into.uv[i * 2 + 1] = v0 + t * (v1 - v0);
  }
}

// A flat piece w by h about c, its right along u and its up along v, its uvs the region given.
function sticker(into, c, u, v, w, h, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const p = (s, t) => add(add(c, u, (s * w) / 2), v, (t * h) / 2);
  quad(into, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], cross(u, v), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// Many small drawings on one canvas, so every placard, face and plate of the room draws in one
// call: each is added with its size and its pen, packed in rows tallest first, and given its
// region once the sheet is finished.
function sheet(width = 2048) {
  const items = [];
  return {
    add(w, h, ppm, draw) {
      const item = { pw: Math.max(8, Math.round(w * ppm)), ph: Math.max(8, Math.round(h * ppm)), draw };
      items.push(item);
      return item;
    },
    finish() {
      let [x, y, row] = [0, 0, 0];
      for (const item of [...items].sort((a, b) => b.ph - a.ph)) {
        if (x + item.pw > width) [x, y, row] = [0, y + row + 6, 0];
        Object.assign(item, { px: x, py: y });
        x += item.pw + 6;
        row = Math.max(row, item.ph);
      }
      const height = y + row;
      const texture = canvasTex(width, height, (pen) => {
        for (const item of items) {
          pen.save();
          pen.translate(item.px, item.py);
          pen.beginPath();
          pen.rect(0, 0, item.pw, item.ph);
          pen.clip();
          item.draw(pen, item.pw, item.ph);
          pen.restore();
        }
      });
      for (const item of items) item.uv = [item.px / width, 1 - (item.py + item.ph) / height, (item.px + item.pw) / width, 1 - item.py / height];
      return texture;
    },
  };
}

// A painted surface lit by the room, its lettering kept legible in the dim.
function printed(texture, glowing = 0.16) {
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.72, metalness: 0.05, emissive: '#FFFFFF', emissiveMap: texture, emissiveIntensity: glowing });
}

///////////////
// Pens
///////////////

const ink = (size, weight = 700) => `${weight} ${Math.round(size)}px ${FACE}`;

function fasteners(pen, points, r, colour = '#A9A69C') {
  for (const [x, y] of points) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.fillStyle = 'rgba(255,255,255,0.55)';
    pen.beginPath();
    pen.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU);
    pen.fill();
  }
}

// One line of lettering fitted inside a width, never past it.
function fitted(pen, words, x, y, width, size, { colour = '#1C1E21', align = 'center', weight = 700, track = 1 } = {}) {
  const font = fitFont(pen, words, width, Math.round(size), FACE, weight, track);
  text(pen, words, x, y, { font, color: colour, align, track: `${track}px` });
}

// A black placard with white lettering, a line or two, in a thin frame.
function placard(lines, { paper = '#1C1E21', ink: colour = '#F1F0EA', frame = '#8E969E' } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = frame;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = paper;
    pen.fillRect(w * 0.025, h * 0.06, w * 0.95, h * 0.88);
    const row = (h * 0.82) / lines.length;
    lines.forEach((line, i) => fitted(pen, line, w / 2, h * 0.09 + row * (i + 0.74), w * 0.86, row * (i === 0 ? 0.72 : 0.6), { colour, track: 2 }));
  };
}

// The hatch's edging, as the floor's square from above, the forward (+z) edge at the top and port
// on the left: white panels round the opening, their seams and fastener rows, blue Velcro squares
// and a stencil.
function edging(pen, w) {
  const E = EDGE.outer;
  const k = w / (2 * E);
  const X = (x) => (E - x) * k;
  const Y = (z) => (E - z) * k;
  const band = (EDGE.outer - EDGE.inner) * k;
  pen.fillStyle = '#EEEDE7';
  pen.fillRect(0, 0, w, w);
  pen.strokeStyle = '#A29E92';
  pen.lineWidth = 2;
  // Panel seams across the band at each side's thirds, and its inner and outer lines.
  for (const t of [-0.32, 0.32]) {
    pen.beginPath();
    pen.moveTo(X(t), 0);
    pen.lineTo(X(t), band);
    pen.moveTo(X(t), w - band);
    pen.lineTo(X(t), w);
    pen.moveTo(0, Y(t));
    pen.lineTo(band, Y(t));
    pen.moveTo(w - band, Y(t));
    pen.lineTo(w, Y(t));
    pen.stroke();
  }
  pen.strokeRect(band * 0.12, band * 0.12, w - band * 0.24, w - band * 0.24);
  // Fastener rows down the middle of the band.
  const mid = (EDGE.inner + EDGE.outer) / 2;
  const heads = [];
  for (let s = -0.8; s <= 0.81; s += 0.1) {
    if (Math.abs(s) > mid - EDGE.r1 * 0.6) continue;
    heads.push([X(s), Y(mid)], [X(s), Y(-mid)], [X(mid), Y(s)], [X(-mid), Y(s)]);
  }
  fasteners(pen, heads, w * 0.0065);
  // Blue Velcro squares, a few to a side.
  pen.fillStyle = '#3D6FB6';
  const v = 0.045 * k;
  for (const [x, z] of [[0.55, mid], [-0.15, mid], [0.6, -mid], [-0.55, -mid], [mid, 0.15], [-mid, -0.4], [-mid, 0.45]]) pen.fillRect(X(x) - v / 2, Y(z) - v / 2, v, v);
  // The stencil on the forward band, read walking forward.
  fitted(pen, 'LIFT  HATCH  04', w / 2, Y(mid) + band * 0.18, band * 3.2, band * 0.42, { colour: '#4B4F52' });
}

// The card catalogue's face: sixty drawer fronts in ten columns, two to each volume, a brass
// holder and a card on each, the volume plates over them, and the working drawer's dark slot.
function catalogueFace(pen, w, h) {
  const k = w / (CAT.z1 - CAT.z0);
  const top = CAT.top - 0.04;
  const Y = (y) => (top - y) * k;
  const Z = (z) => (z - CAT.z0) * k;
  pen.fillStyle = '#6E757C';
  pen.fillRect(0, 0, w, h);
  // The band of volume plates.
  for (let v = 0; v < 5; v += 1) {
    const [z0, z1] = [CAT.z0 + v * 2 * DW, CAT.z0 + (v + 1) * 2 * DW];
    const [x, y] = [Z(z0) + 6, Y(top - 0.012)];
    const [pw, ph] = [Z(z1) - Z(z0) - 12, Y(CAT.high + 0.012) - y];
    pen.fillStyle = '#B8893A';
    pen.fillRect(x, y, pw, ph);
    pen.fillStyle = '#1C1E21';
    pen.fillRect(x + 4, y + 4, pw - 8, ph - 8);
    fitted(pen, `VOL ${VOLUMES[v]}`, (Z(z0) + Z(z1)) / 2, Y(CAT.high + 0.034), pw * 0.7, 0.05 * k, { colour: '#F1F0EA', track: 3 });
  }
  // The drawers.
  for (let col = 0; col < CAT.cols; col += 1) {
    for (let row = 0; row < CAT.rows; row += 1) {
      const [x, y, dw, dh] = [Z(CAT.z0 + col * DW) + 3, Y(CAT.high - row * DH) + 3, DW * k - 6, DH * k - 6];
      if (col === DRAWER.col && row === DRAWER.row) {
        pen.fillStyle = '#121518';
        pen.fillRect(x, y, dw, dh);
        continue;
      }
      drawerFront(pen, x, y, dw, dh, col, row);
    }
  }
}

// One drawer's front: its bevel, the brass label holder and the card in it with the range of
// shelfmarks the drawer holds.
function drawerFront(pen, x, y, w, h, col, row) {
  pen.fillStyle = '#C9CDD0';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#E4E7E9';
  pen.fillRect(x, y, w, h * 0.05);
  pen.fillRect(x, y, w * 0.05, h);
  pen.fillStyle = '#8F959A';
  pen.fillRect(x, y + h * 0.95, w, h * 0.05);
  pen.fillRect(x + w * 0.95, y, w * 0.05, h);
  const [hw, hh] = [w * 0.8, h * 0.3];
  const [hx, hy] = [x + (w - hw) / 2, y + h * 0.12];
  pen.fillStyle = '#B8893A';
  pen.fillRect(hx, hy, hw, hh);
  pen.fillStyle = '#F4EBD6';
  pen.fillRect(hx + hw * 0.06, hy + hh * 0.14, hw * 0.88, hh * 0.72);
  const [from, to] = range(col, row);
  fitted(pen, `${from}-${to}`, x + w / 2, hy + hh * 0.7, hw * 0.82, hh * 0.52, { colour: '#1C1E21', track: 0 });
}

// The shelfmarks a drawer holds: forty records to a drawer, twelve drawers to a volume.
function range(col, row) {
  const d = (col % 2) * CAT.rows + row;
  return [String(d * 40 + 1).padStart(4, '0'), String(d * 40 + 40).padStart(4, '0')];
}

// A reading station's upper console face, as seen from its seat: a grey panel, the screen's light
// frame, a tall green keypad left of the screen and a short one right of it under two rotary
// switches, a strip of lamps' words and small toggles over the screen, the station's plate and
// Velcro squares. `t` is the height up the raked face.
function stationFace(n) {
  return (pen, w, h) => {
    const k = w / 0.7;
    const Y = (t) => h - t * k;
    pen.fillStyle = '#7E858C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#8D949A';
    pen.fillRect(w * 0.015, h * 0.015, w * 0.97, h * 0.97);
    // The screen's frame (its edges stand proud in geometry).
    const s = SCREEN.size * k;
    const [sx, sy] = [(w - s) / 2, Y(SCREEN.at) - s / 2];
    pen.fillStyle = '#D9DCDD';
    pen.fillRect(sx - 0.03 * k, sy - 0.03 * k, s + 0.06 * k, s + 0.06 * k);
    pen.fillStyle = '#1A1D20';
    pen.fillRect(sx, sy, s, s);
    // The keypads.
    const pad = (x, y, cols, rows, size) => {
      pen.fillStyle = '#3A4046';
      pen.fillRect(x - size * 0.3, y - size * 0.3, cols * size * 1.25 + size * 0.35, rows * size * 1.25 + size * 0.35);
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          pen.fillStyle = hash(n * 97 + i * 13 + j) > 0.85 ? '#E8D36A' : '#7FD08A';
          pen.fillRect(x + i * size * 1.25, y + j * size * 1.25, size, size);
        }
      }
    };
    const key = 0.016 * k;
    pad(w * 0.035, sy + s * 0.02, 4, 12, key);
    pad(sx + s + 0.04 * k, sy + s * 0.52, 3, 6, key);
    // Rotary switches and their words, over the short keypad.
    ['PAGE', 'VOL'].forEach((word, i) => {
      const [cx, cy] = [sx + s + 0.072 * k, sy + s * (0.1 + i * 0.2)];
      pen.fillStyle = '#25292F';
      pen.beginPath();
      pen.arc(cx, cy, 0.014 * k, 0, TAU);
      pen.fill();
      pen.fillStyle = '#C9CDD0';
      pen.fillRect(cx - 0.002 * k, cy - 0.013 * k, 0.004 * k, 0.012 * k);
      fitted(pen, word, cx, cy + 0.032 * k, 0.07 * k, 0.015 * k, { colour: '#F1F0EA' });
    });
    // The strip over the screen: the lamps' words under them, and a row of small toggles.
    pen.fillStyle = '#C5CACE';
    pen.fillRect(w * 0.05, Y(0.64), w * 0.9, 0.085 * k);
    ['CAT', 'LINK', 'PLATTER'].forEach((word, i) => fitted(pen, word, w * (0.16 + i * 0.12), Y(0.568), 0.09 * k, 0.016 * k, { colour: '#1C1E21' }));
    for (let i = 0; i < 6; i += 1) {
      const x = w * (0.56 + i * 0.06);
      pen.fillStyle = '#25292F';
      pen.fillRect(x, Y(0.625), 0.012 * k, 0.05 * k);
      pen.fillStyle = '#E6E8EA';
      pen.fillRect(x + 0.003 * k, Y(i % 2 ? 0.618 : 0.6), 0.006 * k, 0.016 * k);
    }
    // The station's plate, and Velcro.
    pen.fillStyle = '#1C1E21';
    pen.fillRect(w * 0.06, Y(0.058), w * 0.34, 0.04 * k);
    fitted(pen, n === 1 ? 'STATION 1  ARCHIVIST' : 'STATION 2  READER', w * 0.23, Y(0.028), w * 0.31, 0.024 * k, { colour: '#F1F0EA', track: 1 });
    pen.fillStyle = '#3D6FB6';
    for (const [u, t] of [[0.82, 0.06], [0.9, 0.63], [0.04, 0.63]]) pen.fillRect(w * u, Y(t), 0.04 * k, 0.04 * k);
  };
}

// The lower cabinet's front under the worktop, seen from the room, forward on the left: grey
// panels with their fastener rows, vents, the keyboards' slots, a plate to each station.
function cabinetFront(pen, w, h) {
  const k = w / (STATIONS[1].z1 - STATIONS[0].z0);
  pen.fillStyle = '#7E858C';
  pen.fillRect(0, 0, w, h);
  for (const st of STATIONS) {
    const x0 = (STATIONS[1].z1 - st.z1) * k;
    const pw = 0.7 * k;
    pen.strokeStyle = '#5E656C';
    pen.lineWidth = 2;
    pen.strokeRect(x0 + 3, 3, pw - 6, h - 6);
    pen.fillStyle = '#121518';
    pen.fillRect(x0 + (pw - 0.5 * k) / 2, 0, 0.5 * k, 0.075 * k);
    const heads = [];
    for (let i = 0; i < 6; i += 1) heads.push([x0 + 0.03 * k, h * (0.25 + i * 0.13)], [x0 + pw - 0.03 * k, h * (0.25 + i * 0.13)]);
    fasteners(pen, heads, 0.006 * k, '#9AA1A7');
    pen.fillStyle = '#4A5056';
    for (let i = 0; i < 7; i += 1) pen.fillRect(x0 + pw * 0.62, h * (0.4 + i * 0.075), pw * 0.28, h * 0.03);
    pen.fillStyle = '#1C1E21';
    pen.fillRect(x0 + pw * 0.12, h * 0.42, pw * 0.36, h * 0.16);
    fitted(pen, `STA ${st.n}  CAT ${st.n === 1 ? 'A' : 'B'}`, x0 + pw * 0.3, h * 0.535, pw * 0.32, h * 0.1, { colour: '#F1F0EA' });
  }
}

// The lift hatch's status panel: three lamps (the pad up, the lid open, moving) over their words.
function statusPanel(pen, w, h) {
  pen.fillStyle = '#D8D1BE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7E858C';
  pen.fillRect(w * 0.04, h * 0.08, w * 0.92, h * 0.84);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(w * 0.08, h * 0.13, w * 0.84, h * 0.22);
  fitted(pen, 'LIFT HATCH', w / 2, h * 0.3, w * 0.78, h * 0.16, { colour: '#F1F0EA', track: 3 });
  ['PAD UP', 'LID OPEN', 'MOVING'].forEach((word, i) => fitted(pen, word, w * (0.2 + i * 0.3), h * 0.86, w * 0.26, h * 0.11, { colour: '#F1F0EA' }));
  fasteners(pen, [[w * 0.06, h * 0.5], [w * 0.94, h * 0.5]], h * 0.03);
}

// The step plate's tread from above, its aft edge (the hatch's side) at the bottom.
function stepTread(pen, w, h) {
  pen.fillStyle = '#E9E8E2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9C7BF';
  for (let i = 0; i < 9; i += 1) pen.fillRect(w * (0.06 + i * 0.105), h * 0.12, w * 0.05, h * 0.5);
  fitted(pen, 'STEP', w / 2, h * 0.9, w * 0.4, h * 0.24, { colour: '#6A6E70', track: 4 });
}

///////////////
// The catalogue's records
///////////////

const KIND = { I: 'FLIGHT LOG', II: 'TAPE REEL', III: 'MASTER DISC', IV: 'RACK UNIT', V: 'BOUND VOLUME' };
const SUBJECTS = [
  'Survey of the outer belt', 'Harbour lights, night passage', 'The cold relay, transcripts', 'First landfall, field notes',
  'Northern arc soundings', 'Deep station, crew register', 'The long drift, almanac', 'Signal index, the quiet years',
  'Charts of the narrow sea', 'Manifest, outbound stores', 'Weather of the far moons', 'Registry of lost beacons',
];
const PAGES = 12;

// The k-th record of a volume: its shelfmark, subject, medium, track on the platter and whether
// it is out.
export function record(vol, k) {
  const v = VOLUMES.indexOf(vol);
  const n = 40 * k + 1 + Math.floor(hash(v * 131 + k) * 39);
  const part = 1 + Math.floor(hash(v * 71 + k * 3) * 12);
  return {
    mark: `SP-${vol} ${String(n).padStart(4, '0')}/${String(part).padStart(2, '0')}`,
    subject: SUBJECTS[(v * 5 + k * 7) % SUBJECTS.length],
    kind: KIND[vol],
    track: 100 + Math.floor(hash(v * 13 + k * 17) * 800),
    out: hash(v * 29 + k * 5) > 0.8,
  };
}

// A screen's page: the record in full under the volume's title, and the next four after it.
function page(vol, k, n) {
  return (pen, w, h) => {
    titled(pen, w, h, `CATALOGUE   VOL ${vol}`);
    const r = record(vol, k);
    fitted(pen, r.mark, w * 0.05, h * 0.31, w * 0.9, h * 0.1, { colour: INK.cyan, align: 'left', track: 2 });
    fitted(pen, r.subject, w * 0.05, h * 0.4, w * 0.9, h * 0.062, { colour: INK.caption, align: 'left', weight: 600, track: 0 });
    const rows = [['MEDIUM', r.kind], ['PLATTER', `VOL ${vol}   TRACK ${r.track}`], ['STATUS', r.out ? 'ON LOAN' : 'ON SHELF']];
    rows.forEach(([name, value], i) => {
      const y = h * (0.5 + i * 0.065);
      text(pen, name, w * 0.05, y, { font: ink(h * 0.045), color: INK.dim, track: '1px' });
      fitted(pen, value, w * 0.3, y, w * 0.65, h * 0.05, { colour: name === 'STATUS' ? (r.out ? INK.amber : INK.green) : INK.caption, align: 'left', track: 1 });
    });
    pen.fillStyle = INK.rule;
    pen.fillRect(w * 0.05, h * 0.67, w * 0.9, Math.max(1, h * 0.006));
    for (let i = 1; i <= 4; i += 1) {
      const next = record(vol, (k + i) % PAGES);
      const y = h * (0.67 + i * 0.062);
      fitted(pen, next.mark, w * 0.05, y, w * 0.4, h * 0.042, { colour: INK.cyan, align: 'left', track: 1 });
      fitted(pen, next.subject, w * 0.48, y, w * 0.47, h * 0.042, { colour: INK.dim, align: 'left', weight: 600, track: 0 });
    }
    text(pen, `PAGE ${String(k + 1).padStart(2, '0')} / ${PAGES}    STA ${n}`, w * 0.05, h * 0.97, { font: ink(h * 0.038), color: INK.dim, track: '1px' });
    text(pen, 'SP-09 ARCHIVE', w * 0.95, h * 0.97, { font: ink(h * 0.038), color: INK.dim, align: 'right', track: '1px' });
  };
}

// What each screen shows at a moment: the archivist's pages through the volumes in turn (and the
// open drawer's record while it is out), the reader's through them the other way.
function shown(i, t, focus) {
  const p = Math.floor((t + i * 3.5) / 7);
  if (i === 0 && focus) return { vol: VOLUMES[Math.floor(DRAWER.col / 2)], k: (DRAWER.col % 2) * CAT.rows + DRAWER.row };
  if (i === 0) return { vol: VOLUMES[p % 5], k: Math.floor(p / 5) % PAGES };
  return { vol: VOLUMES[4 - ((p + 2) % 5)], k: (p * 7 + 3) % PAGES };
}

///////////////
// The parts
///////////////

// The room's shell: the lining from the ring frame to the stair's foot, the floor with the hatch's
// square cut out of it, the carpet runner either side of the hatch, the ring frame and its yellow
// sill plate, and the trunk along the crown with a line of round lamps either side of it.
function shell(bins, lens) {
  const { z0, z1 } = ROOM;
  lining(bins.lining, z0, z1, { from: F });
  const w = halfAt(F) + 0.02;
  plate(bins.floor, square(-w, w, z0, z1), F, 1, [rounded(EDGE.outer, EDGE.r1, [PX, PZ])]);
  plate(bins.carpet, square(-0.5, 0.5, z0, PZ - EDGE.outer), F + 0.005);
  plate(bins.carpet, square(-0.5, 0.5, PZ + EDGE.outer, z1), F + 0.005);
  ringFrame(bins.rib, z0, { from: F, half: ROOM.half, high: ROOM.high });
  cube(bins.rail, 2 * ROOM.half, 0.012, 0.16, 0, F + 0.006, z0);
  const crown = AXIS + LINING;
  cube(bins.surround, 0.2, 0.05, z1 - z0 - 0.3, 0, crown - 0.04, (z0 + z1) / 2, ['+v']);
  for (const z of [5.6, 6.6, 7.6]) cube(bins.dark, 0.13, 0.006, 0.36, 0, crown - 0.066, z);
  for (const s of [-1, 1]) {
    for (const z of [5.55, 6.45, 7.35, 8.15]) {
      const x = s * 0.42;
      const at = [x, AXIS + Math.sqrt(LINING * LINING - x * x), z];
      const n = unit([-x, AXIS - at[1], 0]);
      disc(bins.steel, add(at, n, 0.014), n, 0.1, { r0: 0.074, sides: 16 });
      cone(bins.steel, add(at, n, -0.01), add(at, n, 0.014), 0.1, 0.1, { sides: 16 });
      disc(lens, add(at, n, 0.012), n, 0.075, { sides: 16, colour: rgb(LAMPS.white) });
    }
  }
}

// The hatch round the pad's hole: the white fastened edging (painted on the room's sheet), the
// steel flange inside it and its collar down to the shaft, the lid's hinge leaves, the grab hoop
// and the step plate.
function hatch(bins, art, later) {
  const centre = [PX, PZ];
  const outer = rounded(EDGE.outer, EDGE.r1, centre);
  const inner = rounded(EDGE.inner, EDGE.r0, centre);
  const hole = circle(PAD_R + 0.008, 48, centre);
  const top = F + 0.018;
  const paint = art.add(2 * EDGE.outer, 2 * EDGE.outer, 400, edging);
  later.push(() => {
    const from = bins.decal.position.length / 3;
    plate(bins.decal, outer, top, 1, [inner]);
    remap(bins.decal, from, paint.uv, (x, y, z) => [(EDGE.outer - (x - PX)) / (2 * EDGE.outer), (z - PZ + EDGE.outer) / (2 * EDGE.outer)]);
  });
  skirt(bins.white, outer, F, top, centre);
  skirt(bins.white, inner, F + 0.003, top, centre, true);
  plate(bins.panel, inner, F + 0.003, 1, [hole]);
  plate(bins.dark, outer, F - 0.06, -1, [hole]);
  skirt(bins.white, hole, F - 0.06, F + 0.003, centre, true);
  skirt(bins.white, circle(LAYOUT.shaft.r, 32, centre), F - 0.14, F - 0.055, centre, true);
  plate(bins.dark, circle(PAD_R + 0.03, 48, centre), F + 0.0045, 1, [hole]);
  // The lid's hinge leaves on the port edge.
  for (const dz of [-0.6, 0, 0.6]) cube(bins.steel, 0.08, 0.012, 0.2, LID.hinge + 0.07, top + 0.006, PZ + dz);
  // The grab hoop on the deck, along z, and its feet.
  const [gx, gz] = HATCH.grab;
  const hoop = [[gx, top, gz - 0.11]];
  for (let i = 0; i <= 10; i += 1) {
    const a = PI - (PI * i) / 10;
    hoop.push([gx, top + 0.1 + 0.1 * Math.sin(a), gz + 0.11 * Math.cos(a)]);
  }
  hoop.push([gx, top, gz + 0.11]);
  pipe(bins.rail, hoop, 0.017, 8);
  for (const s of [-1, 1]) cube(bins.steel, 0.06, 0.012, 0.06, gx, top + 0.006, gz + s * 0.11);
  // The step plate at the forward edge, its yellow nosing on the hatch's side.
  const sz = PZ + EDGE.outer + 0.14;
  cube(bins.white, 0.5, 0.03, 0.24, 0.1, F + 0.015, sz, ['+v']);
  cube(bins.rail, 0.5, 0.032, 0.03, 0.1, F + 0.016, sz - 0.12);
  const tread = art.add(0.46, 0.2, 300, stepTread);
  later.push(() => sticker(bins.decal, [0.1, F + 0.0305, sz + 0.01], [-1, 0, 0], [0, 0, 1], 0.46, 0.2, tread.uv));
}

// The lid on its hinge: both faces painted (the inner face grey with its fasteners and the LATCH
// ring round the lever's boss, the outer white with its stencil), the window through it, the
// lever, the hinge's knuckles, and the WARNING plate (22).
function lid(zone, mats) {
  const group = new THREE.Group();
  group.position.set(LID.hinge, LID.top - LID.thick / 2, PZ);
  zone.add(group);
  const L = LID.half * 2;
  const t = LID.thick / 2;
  const mid = [-LID.half, 0];
  const outline = rounded(LID.half, LID.corner, mid);
  const bore = circle(LID.window, 24, mid);
  const into = { face: bin(), white: bin(), steel: bin(), dark: bin(), glass: bin() };
  plate(into.face, outline, t, 1, [bore]);
  remap(into.face, 0, [0.5, 0, 1, 1], (x, y, z) => [-x / L, (z + LID.half) / L]);
  const under = into.face.position.length / 3;
  plate(into.face, outline, -t, -1, [bore]);
  remap(into.face, under, [0, 0, 0.5, 1], (x, y, z) => [(z + LID.half) / L, -x / L]);
  skirt(into.white, outline, -t, t, mid);
  skirt(into.dark, bore, -t, t, mid, true);
  for (const s of [-1, 1]) {
    disc(into.steel, [mid[0], s * (t + 0.004), 0], [0, s, 0], 0.1, { r0: LID.window, sides: 24 });
    cone(into.steel, [mid[0], s * t, 0], [mid[0], s * (t + 0.004), 0], 0.1, 0.1, { sides: 24 });
    disc(into.glass, [mid[0], s * 0.006, 0], [0, s, 0], LID.window, { sides: 24 });
  }
  // The hinge's knuckles along the port edge.
  for (const dz of [-0.6, 0, 0.6]) rod(into.steel, [0, 0, dz - 0.1], [0, 0, dz + 0.1], 0.03, 10);
  // The lever on the inner face: a boss, an arm 0.25 m along the face, a grip standing off it.
  const boss = [-1.3, -t, -0.32];
  rod(into.steel, boss, add(boss, [0, -0.035, 0]), 0.045, 12);
  disc(into.steel, add(boss, [0, -0.035, 0]), [0, -1, 0], 0.045, { sides: 12 });
  rod(into.steel, add(boss, [0, -0.03, 0]), add(boss, [0, -0.03, 0.25]), 0.013, 8);
  rod(into.dark, add(boss, [0, -0.03, 0.25]), add(boss, [0, -0.12, 0.25]), 0.02, 10);
  // The pressure valve low on the inner face (22): a chrome body, its dark dial and a tee handle;
  // and the grab handle the lid is pulled shut by.
  const valve = [-0.36, -t, -0.42];
  rod(into.steel, valve, add(valve, [0, -0.06, 0]), 0.05, 14);
  disc(into.dark, add(valve, [0, -0.061, 0]), [0, -1, 0], 0.044, { sides: 14 });
  rod(into.steel, add(valve, [0, -0.06, 0]), add(valve, [0, -0.09, 0]), 0.01, 6);
  rod(into.steel, add(valve, [0.04, -0.09, 0]), add(valve, [-0.04, -0.09, 0]), 0.009, 6);
  pipe(into.steel, [[-0.5, -t, 0.2], [-0.5, -t - 0.065, 0.23], [-0.5, -t - 0.065, 0.47], [-0.5, -t, 0.5]], 0.012, 8);
  // A flush pull on the outer face, at the far edge.
  cube(into.dark, 0.05, 0.006, 0.18, -L + 0.12, t + 0.003, 0);
  meshes(group, into, { ...mats, face: printed(canvasTex(1280, 640, lidFaces), 0.1) }, 'lid');
  // The WARNING plate over the window on the inner face, read with the lid standing open.
  const warn = bin();
  sticker(warn, [-1.16, -t - 0.002, 0.03], [0, 0, 1], [-1, 0, 0], 0.28, 0.1);
  mesh(group, warn, printed(canvasTex(420, 150, warningPlate), 0.22), 'sp-lid-warning');
  return group;
}

// The lid's two faces on one canvas: the inner face (left half, the far edge up as it stands
// open) and the outer face (right half, forward up as it lies shut).
function lidFaces(pen) {
  const s = 640;
  const k = s / (LID.half * 2);
  pen.fillStyle = '#8A9096';
  pen.fillRect(0, 0, s, s);
  pen.strokeStyle = '#6A7076';
  pen.lineWidth = 4;
  pen.strokeRect(0.06 * k, 0.06 * k, s - 0.12 * k, s - 0.12 * k);
  const ring = [];
  for (let i = 0; i <= 14; i += 1) {
    const a = 0.1 * k + (i / 14) * (s - 0.2 * k);
    ring.push([a, 0.035 * k], [a, s - 0.035 * k], [0.035 * k, a], [s - 0.035 * k, a]);
  }
  fasteners(pen, ring, 0.009 * k, '#B4B8BC');
  // LATCH and UNLATCH round the lever's boss (1.3 m from the hinge, 0.32 m aft of the middle).
  const [bx, by] = [(-0.32 + LID.half) * k, (LID.half * 2 - 1.3) * k];
  pen.fillStyle = '#E8E9EA';
  pen.beginPath();
  pen.arc(bx, by, 0.09 * k, 0, TAU);
  pen.fill();
  pen.fillStyle = '#5A6066';
  pen.beginPath();
  pen.arc(bx, by, 0.05 * k, 0, TAU);
  pen.fill();
  fitted(pen, 'LATCH', bx, by + 0.083 * k, 0.08 * k, 0.024 * k, { colour: '#1C1E21', track: 0 });
  fitted(pen, 'UNLATCH', bx, by - 0.062 * k, 0.1 * k, 0.024 * k, { colour: '#1C1E21', track: 0 });
  pen.fillStyle = '#3D6FB6';
  for (const [u, v] of [[0.8, 0.3], [0.2, 0.75], [0.8, 0.82]]) pen.fillRect(u * s, v * s, 0.045 * k, 0.045 * k);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(s * 0.56, s * 0.62, s * 0.32, s * 0.06);
  fitted(pen, 'SP-09  HATCH 04', s * 0.72, s * 0.665, s * 0.29, s * 0.04, { colour: '#F1F0EA' });
  pen.save();
  pen.translate(s, 0);
  pen.fillStyle = '#ECEBE5';
  pen.fillRect(0, 0, s, s);
  pen.strokeStyle = '#A29E92';
  pen.lineWidth = 3;
  pen.strokeRect(0.08 * k, 0.08 * k, s - 0.16 * k, s - 0.16 * k);
  fasteners(pen, ring, 0.009 * k);
  fitted(pen, 'LIFT HATCH', s / 2, s * 0.3, s * 0.6, s * 0.09, { colour: '#3A3E42', track: 6 });
  fitted(pen, 'KEEP CLEAR WHILE THE LIFT RUNS', s / 2, s * 0.76, s * 0.7, s * 0.045, { colour: '#3A3E42', track: 2 });
  pen.fillStyle = '#3D6FB6';
  for (const [u, v] of [[0.15, 0.15], [0.8, 0.12], [0.18, 0.84], [0.82, 0.86]]) pen.fillRect(u * s, v * s, 0.045 * k, 0.045 * k);
  pen.restore();
}

// The WARNING plate (22): yellow, black-edged, its word and its small print.
function warningPlate(pen, w, h) {
  pen.fillStyle = '#1C1E21';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E7B416';
  pen.fillRect(w * 0.025, h * 0.06, w * 0.95, h * 0.88);
  pen.fillStyle = '#1C1E21';
  for (const [x, y, sx] of [[0.04, 0.1, 1], [0.96, 0.1, -1]]) {
    pen.beginPath();
    pen.moveTo(w * x, h * y);
    pen.lineTo(w * (x + sx * 0.06), h * y);
    pen.lineTo(w * x, h * (y + 0.16));
    pen.fill();
  }
  fitted(pen, 'WARNING', w / 2, h * 0.38, w * 0.6, h * 0.25, { colour: '#1C1E21', track: 3 });
  fitted(pen, 'LID SHUTS WHEN THE LIFT GOES DOWN.', w / 2, h * 0.62, w * 0.88, h * 0.14, { colour: '#1C1E21', weight: 600, track: 0 });
  fitted(pen, 'KEEP HANDS CLEAR OF THE HINGE.', w / 2, h * 0.82, w * 0.88, h * 0.14, { colour: '#1C1E21', weight: 600, track: 0 });
}

// The two reading stations: the lower cabinet with the keyboards' slots, the carpeted worktop,
// the raked upper console with its screens, frames and lamps, the carpeted cap, the seats, and
// the keyboards on their shelves.
function stations(zone, bins, lens, art, later, mats, own) {
  const [z0, z1] = [STATIONS[0].z0, STATIONS[1].z1];
  const mid = (z0 + z1) / 2;
  const long = z1 - z0;
  // The lower cabinet, its recessed kick, and its front painted.
  const low = F + 0.08;
  const high = DESK.slot + 0.075;
  cube(bins.panel, DESK.front - DESK.back, DESK.slot - low, long, (DESK.front + DESK.back) / 2, (DESK.slot + low) / 2, mid, ['+u']);
  cube(bins.dark, 0.05, 0.08, long, DESK.front - 0.06, F + 0.04, mid);
  cube(bins.dark, DESK.front - DESK.back, 0.004, long, (DESK.front + DESK.back) / 2, high - 0.005, mid);
  const front = art.add(long, high - low, 300, cabinetFront);
  later.push(() => sticker(bins.decal, [DESK.front + 0.001, (high + low) / 2, mid], [0, 0, -1], [0, 1, 0], long, high - low, front.uv));
  // The worktop, its nosing and its carpet.
  cube(bins.panel, DESK.nose - DESK.face, 0.05, long, (DESK.nose + DESK.face) / 2, DESK.top - 0.025, mid);
  cube(bins.surround, 0.02, 0.056, long + 0.01, DESK.nose, DESK.top - 0.026, mid);
  plate(bins.carpet, square(DESK.face, DESK.nose - 0.01, z0, z1), DESK.top + 0.001);
  // The upper console: its raked face (painted), its sides back to the wall, its cap and carpet.
  const v = unit([-DESK.rake, DESK.cap - DESK.top, 0]);
  const u = [0, 0, -1];
  const n = cross(u, v);
  const slant = Math.hypot(DESK.rake, DESK.cap - DESK.top);
  for (const [s, z] of [[-1, z0], [1, z1]]) {
    quad(bins.panel, [[DESK.face, DESK.top, z], [DESK.back, DESK.top, z], [DESK.back, DESK.cap, z], [DESK.face - DESK.rake, DESK.cap, z]], [0, 0, s]);
  }
  const capFront = DESK.face - DESK.rake + 0.02;
  cube(bins.panel, capFront - DESK.back, 0.04, long + 0.02, (capFront + DESK.back) / 2, DESK.cap + 0.02, mid);
  plate(bins.carpet, square(-1.56, capFront - 0.005, z0 - 0.005, z1 + 0.005), DESK.cap + 0.041);
  own.screens = [];
  own.keys = [];
  for (const st of STATIONS) {
    const at = (a, b, d = 0) => add(add(add([DESK.face, DESK.top, st.z], u, a), v, b), n, d);
    const paint = art.add(0.7, slant, 700, stationFace(st.n));
    later.push(() => sticker(bins.decal, at(0, slant / 2, 0.001), u, v, 0.7, slant, paint.uv));
    // The screen's frame standing proud round it, and the screen.
    const half = SCREEN.size / 2 + 0.015;
    for (const [a, b, w, h] of [[0, half, half * 2 + 0.03, 0.03], [0, -half, half * 2 + 0.03, 0.03], [half, 0, 0.03, half * 2], [-half, 0, 0.03, half * 2]]) {
      block(bins.white, at(a, SCREEN.at + b, 0.012), [u, v, n], [w / 2, h / 2, 0.012]);
    }
    const now = shown(st.n - 1, 0, false);
    const glass = bin();
    sticker(glass, at(0, SCREEN.at, 0.004), u, v, SCREEN.size, SCREEN.size);
    const screen = mesh(zone, glass, new THREE.MeshBasicMaterial({ map: canvasTex(400, 400, page(now.vol, now.k, st.n)), toneMapped: false, fog: false }), `sp-vestibule-screen-${st.n}`);
    own.screens.push({ mesh: screen, key: `${now.vol}:${now.k}` });
    // The lamps over the screen, over their words: CAT green, LINK blue, PLATTER green.
    [LAMPS.green, LAMPS.blue, LAMPS.green].forEach((c, i) => disc(lens, at(0.7 * (0.16 + i * 0.12) - 0.35, 0.605, 0.002), n, 0.01, { sides: 10, colour: rgb(c) }));
    chair(bins, st.x, st.z, st.n === 1 ? 0 : 0.3, st.n === 1);
    // The keyboard on its shelf.
    const group = new THREE.Group();
    group.position.set(KEYS.in, DESK.tray, st.z);
    zone.add(group);
    const tray = { panel: bin(), dark: bin(), white: bin(), keys: bin() };
    cube(tray.panel, 0.3, 0.014, 0.5, 0, 0, 0);
    cube(tray.dark, 0.016, 0.03, 0.5, 0.15, 0.008, 0);
    cube(tray.white, 0.16, 0.024, 0.44, 0.03, 0.019, 0, ['+v']);
    sticker(tray.keys, [0.03, 0.0312, 0], [0, 0, -1], [-1, 0, 0], 0.44, 0.16, own.keysUV);
    meshes(group, tray, { ...mats, keys: own.moving }, `keys-${st.n}`);
    own.keys.push({ group, out: null });
  }
  // Left on the reader's cap (34): a headset and a catalogue binder.
  const capY = DESK.cap + 0.041;
  const [hx, hz] = [-1.38, 8.15];
  for (const s of [-1, 1]) {
    rod(bins.harness, [hx, capY, hz + s * 0.085], [hx, capY + 0.035, hz + s * 0.085], 0.042, 12);
    disc(bins.harness, [hx, capY + 0.035, hz + s * 0.085], [0, 1, 0], 0.042, { sides: 12 });
  }
  const band = [];
  for (let i = 0; i <= 8; i += 1) band.push([hx + 0.09 * Math.sin((PI * i) / 8), capY + 0.02, hz - 0.085 * Math.cos((PI * i) / 8)]);
  pipe(bins.steel, band, 0.008, 6);
  rod(bins.harness, [hx, capY + 0.03, hz + 0.085], [hx + 0.11, capY + 0.03, hz + 0.13], 0.005, 5);
  const [bx, bz] = [-1.355, 7.85];
  cube(bins.velcro, 0.17, 0.005, 0.26, bx, capY + 0.003, bz);
  cube(bins.white, 0.16, 0.026, 0.25, bx + 0.004, capY + 0.018, bz);
  cube(bins.velcro, 0.17, 0.005, 0.26, bx, capY + 0.033, bz);
  cube(bins.velcro, 0.012, 0.036, 0.26, bx + 0.085, capY + 0.018, bz);
}

// A grey seat on its track, facing -x (34), turned `turn` about its pedestal: the pedestal, the
// pan with its rolled front and sides, the back leaning back with its rounded edges and its lighter
// shell behind, a lighter cloth face on pan and back, the headrest on two posts with the black strap
// down its front, the arms with their black pads.
function chair(bins, sx, sz, turn = 0, belt = false) {
  const marks = Object.fromEntries(Object.entries(bins).map(([name, heap]) => [name, heap.position.length]));
  const x = sx - 0.05;
  for (const dz of [-0.14, 0.14]) cube(bins.steel, 0.56, 0.025, 0.04, x + 0.02, F + 0.0125, sz + dz);
  cube(bins.dark, 0.34, 0.07, 0.34, x + 0.02, F + 0.06, sz);
  rod(bins.steel, [x + 0.02, F + 0.09, sz], [x + 0.02, F + 0.37, sz], 0.045, 10);
  cube(bins.dark, 0.46, 0.05, 0.46, x, F + 0.385, sz);
  cube(bins.seat, 0.46, 0.08, 0.42, x + 0.005, F + 0.45, sz);
  cube(bins.panel, 0.36, 0.006, 0.32, x, F + 0.493, sz);
  rod(bins.seat, [x - 0.225, F + 0.45, sz - 0.21], [x - 0.225, F + 0.45, sz + 0.21], 0.042, 8);
  for (const s of [-1, 1]) rod(bins.seat, [x - 0.225, F + 0.45, sz + s * 0.21], [x + 0.23, F + 0.45, sz + s * 0.21], 0.04, 8);
  const lean = unit([0.08, 1, 0]);
  const axes = [unit([1, -0.08, 0]), lean, [0, 0, 1]];
  const back = [x + 0.27, F + 0.74, sz];
  block(bins.seat, back, axes, [0.05, 0.25, 0.19]);
  for (const s of [-1, 1]) rod(bins.seat, add(add(back, lean, -0.25), [0, 0, s * 0.19]), add(add(back, lean, 0.22), [0, 0, s * 0.19]), 0.05, 8);
  rod(bins.seat, add(add(back, lean, 0.22), [0, 0, -0.19]), add(add(back, lean, 0.22), [0, 0, 0.19]), 0.05, 8);
  block(bins.panel, [x + 0.326, F + 0.72, sz], axes, [0.008, 0.22, 0.21]);
  block(bins.panel, add(back, axes[0], -0.053), axes, [0.004, 0.2, 0.14]);
  // The headrest (34): a broad pad rolled on all four edges, the strap down its front.
  const head = [x + 0.3, F + 1.17, sz];
  const [hu, hv, hw] = [0.05, 0.1, 0.16];
  block(bins.seat, head, axes, [hu, hv, hw]);
  for (const t of [-1, 1]) rod(bins.seat, add(add(head, lean, t * hv), [0, 0, -hw]), add(add(head, lean, t * hv), [0, 0, hw]), hu, 8);
  for (const s of [-1, 1]) rod(bins.seat, add(add(head, lean, -hv), [0, 0, s * hw]), add(add(head, lean, hv), [0, 0, s * hw]), hu, 8);
  block(bins.harness, add(head, axes[0], -hu - 0.006), axes, [0.006, hv + 0.035, 0.04]);
  for (const dz of [-0.08, 0.08]) rod(bins.steel, [x + 0.3, F + 0.97, sz + dz], [x + 0.3, F + 1.03, sz + dz], 0.008, 6);
  for (const s of [-1, 1]) {
    cube(bins.seat, 0.36, 0.05, 0.07, x + 0.02, F + 0.66, sz + s * 0.27);
    cube(bins.harness, 0.3, 0.012, 0.074, x + 0.0, F + 0.69, sz + s * 0.27);
    rod(bins.steel, [x + 0.12, F + 0.48, sz + s * 0.27], [x + 0.12, F + 0.637, sz + s * 0.27], 0.015, 6);
  }
  // The archivist's lap belt: two black straps over the pan from the arms' pivots to a buckle.
  if (belt) {
    for (const s of [-1, 1]) {
      block(bins.harness, [x + 0.02, F + 0.5, sz + s * 0.2], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.15, 0.006, 0.03]);
      rod(bins.harness, [x - 0.12, F + 0.495, sz + s * 0.2], [x + 0.2, F + 0.495, sz + s * 0.2], 0.01, 6);
    }
    block(bins.steel, [x - 0.14, F + 0.508, sz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.03, 0.006, 0.04]);
  }
  if (turn) spin(bins, marks, [x + 0.02, sz], turn);
}

// The corners laid in each heap since `marks`, turned by `a` about the upright through [cx, cz].
function spin(bins, marks, [cx, cz], a) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (const [name, heap] of Object.entries(bins)) {
    for (let i = marks[name]; i < heap.position.length; i += 3) {
      const [x, z] = [heap.position[i] - cx, heap.position[i + 2] - cz];
      heap.position[i] = cx + x * c + z * s;
      heap.position[i + 2] = cz - x * s + z * c;
      const [nx, nz] = [heap.normal[i], heap.normal[i + 2]];
      heap.normal[i] = nx * c + nz * s;
      heap.normal[i + 2] = -nx * s + nz * c;
    }
  }
}

// The card catalogue: plinth, body and top, its face painted on the room's sheet, the stiles
// between the volumes, brass pulls, and the one drawer that pulls out on its cards.
function catalogue(zone, bins, art, later, mats, own) {
  const C = CAT;
  const midZ = (C.z0 + C.z1) / 2;
  const wide = C.z1 - C.z0;
  const top = C.top - 0.04;
  cube(bins.dark, C.back - C.face - 0.04, 0.1, wide - 0.02, (C.face + 0.04 + C.back) / 2, F + 0.05, midZ);
  cube(bins.panel, C.back - C.face, top - (F + 0.1), wide, (C.face + C.back) / 2, (F + 0.1 + top) / 2, midZ, ['-u']);
  cube(bins.seat, C.back - C.face + 0.05, 0.04, wide + 0.06, (C.face - 0.03 + C.back + 0.02) / 2, C.top - 0.02, midZ);
  const face = art.add(wide, top - (F + 0.1), 1000, catalogueFace);
  later.push(() => sticker(bins.decal, [C.face - 0.001, (F + 0.1 + top) / 2, midZ], [0, 0, 1], [0, 1, 0], wide, top - (F + 0.1), face.uv));
  // Stiles between the volumes and rails over and under the drawers, standing proud.
  for (let v = 0; v <= 5; v += 1) cube(bins.panel, 0.014, C.high - C.low + 0.02, 0.01, C.face - 0.007, (C.low + C.high) / 2, C.z0 + v * 2 * DW);
  for (const y of [C.low - 0.005, C.high + 0.005]) cube(bins.panel, 0.014, 0.01, wide, C.face - 0.007, y, midZ);
  // The pulls, a brass cup under each card.
  const centre = (col, row) => [C.z0 + (col + 0.5) * DW, C.high - (row + 0.5) * DH];
  for (let col = 0; col < C.cols; col += 1) {
    for (let row = 0; row < C.rows; row += 1) {
      if (col === DRAWER.col && row === DRAWER.row) continue;
      const [z, y] = centre(col, row);
      cube(bins.gold, 0.004, 0.026, 0.05, C.face - 0.003, y - 0.028, z);
      cube(bins.gold, 0.016, 0.012, 0.046, C.face - 0.011, y - 0.036, z);
    }
  }
  // The drawer that works.
  const [dz, dy] = centre(DRAWER.col, DRAWER.row);
  const group = new THREE.Group();
  group.position.set(C.face, dy, dz);
  zone.add(group);
  const into = { rib: bin(), white: bin(), surround: bin(), velcro: bin(), gold: bin(), keys: bin() };
  const [w, h] = [DW - 0.008, DH - 0.008];
  cube(into.rib, 0.014, h, w, -0.007, 0, 0, ['-u']);
  sticker(into.keys, [-0.0141, 0, 0], [0, 0, 1], [0, 1, 0], w, h, own.drawerUV);
  cube(into.gold, 0.004, 0.026, 0.05, -0.016, -0.028, 0);
  cube(into.gold, 0.016, 0.012, 0.046, -0.024, -0.036, 0);
  cube(into.white, DRAWER.deep, 0.006, w - 0.01, DRAWER.deep / 2, -h / 2 + 0.006, 0);
  for (const s of [-1, 1]) cube(into.white, DRAWER.deep, h - 0.03, 0.005, DRAWER.deep / 2, -0.012, s * (w / 2 - 0.007));
  cube(into.white, 0.005, h - 0.03, w - 0.01, DRAWER.deep - 0.003, -0.012, 0);
  for (let i = 0; i < 26; i += 1) {
    const x = 0.03 + i * 0.013;
    const tab = i % 6 === 0;
    const y1 = -h / 2 + 0.085 + (tab ? 0.012 : hash(i * 7.3) * 0.004);
    quad(tab ? into.velcro : into.surround, [[x, -h / 2 + 0.01, -0.036], [x, -h / 2 + 0.01, 0.036], [x, y1, 0.036], [x, y1, -0.036]], [-1, 0, 0]);
  }
  meshes(group, into, { ...mats, keys: own.moving }, 'drawer');
  own.drawer = group;
  own.open = 0;
}

// On the catalogue's top: the reading lamp (a yellow shade on a steel arm, lit warm, its pool on
// the top), the mug, a few loose cards.
function desk(zone, bins, lens) {
  const { base, elbow, head } = LAMP_AT;
  rod(bins.steel, base, add(base, [0, 0.025, 0]), 0.075, 16);
  disc(bins.steel, add(base, [0, 0.025, 0]), [0, 1, 0], 0.075, { sides: 16 });
  rod(bins.steel, add(base, [0, 0.025, 0]), elbow, 0.011, 8);
  rod(bins.steel, elbow, head, 0.011, 8);
  rod(bins.dark, add(elbow, [0, 0, -0.02]), add(elbow, [0, 0, 0.02]), 0.02, 8);
  const mouth = add(head, [-0.04, -0.13, -0.02]);
  cone(bins.rail, head, mouth, 0.03, 0.075, { sides: 16 });
  cone(lens, add(head, [0, -0.005, 0]), add(mouth, [0, 0.003, 0]), 0.026, 0.07, { sides: 16, inward: true, colour: rgb('#FFE7C2') });
  disc(lens, add(mouth, [0.008, 0.025, 0.004]), sub(mouth, head), 0.03, { sides: 12, colour: rgb('#FFF6E4') });
  glow(zone, LAMPS.warm, 0.32, mouth[0], mouth[1] - 0.01, mouth[2], 0.7);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: poolTexture(), color: LAMPS.warm, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  pool.rotation.x = -PI / 2;
  pool.position.set(1.05, CAT.top + 0.004, 7.62);
  pool.name = 'sp-vestibule-pool';
  zone.add(pool);
  // The mug: white, a blue band, its handle toward the aisle, tea in it.
  const [mx, my, mz] = MUG;
  rod(bins.white, [mx, my, mz], [mx, my + 0.1, mz], 0.042, 16);
  rod(bins.velcro, [mx, my + 0.055, mz], [mx, my + 0.07, mz], 0.0425, 16);
  disc(bins.tape, [mx, my + 0.088, mz], [0, 1, 0], 0.038, { sides: 16 });
  cone(bins.white, [mx, my + 0.1, mz], [mx, my + 0.088, mz], 0.042, 0.038, { sides: 16, inward: true });
  const loop = [];
  for (let i = 0; i <= 6; i += 1) {
    const a = -PI / 2 + (PI * i) / 6;
    loop.push([mx - 0.042 - 0.028 * Math.cos(a), my + 0.05 + 0.028 * Math.sin(a), mz]);
  }
  pipe(bins.white, loop, 0.007, 6);
  // Loose cards.
  for (const [cx, cz, turn] of [[0.98, 7.62, 0.2], [1.02, 7.66, -0.15], [1.1, 7.5, 0.5]]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const p = (a, b) => [cx + a * c - b * s, CAT.top + 0.003, cz + a * s + b * c];
    quad(bins.surround, [p(-0.06, -0.04), p(0.06, -0.04), p(0.06, 0.04), p(-0.06, 0.04)], [0, 1, 0]);
  }
}

let pooled = null;
function poolTexture() {
  if (pooled) return pooled;
  pooled = canvasTex(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
  return pooled;
}

// The walls' fittings: a yellow handrail and the lift hatch's status panel aft on the starboard
// wall, placards, and the ring frame's ARCHIVE plates with their lamps.
function fittings(zone, bins, lens, art, later, own) {
  const rail = -halfAt(F + 1.0) + 0.075;
  pipe(bins.rail, [[rail, F + 1.0, 5.3], [rail, F + 1.0, 6.8]], 0.016, 8);
  for (const z of [5.35, 6.75]) rod(bins.steel, [rail - 0.08, F + 1.0, z], [rail, F + 1.0, z], 0.01, 6);
  // The status panel; its three lamps are lit by idle.
  const panel = onWall(-1, F + 1.38, 5.75, 0.006);
  const paint = art.add(0.3, 0.16, 900, statusPanel);
  later.push(() => sticker(bins.decal, panel.c, panel.u, panel.v, 0.3, 0.16, paint.uv));
  own.status = ['pad', 'lid', 'moving'].map((name, i) => {
    const made = bin();
    disc(made, add(add(add(panel.c, panel.u, (i - 1) * 0.09), panel.v, -0.015), panel.n, 0.004), panel.n, 0.017, { sides: 14 });
    return mesh(zone, made, basic('#FFFFFF', { fog: false }), `sp-vestibule-status-${name}`);
  });
  // Placards: the room's name over the lid, the stations' over them.
  const signs = [
    [onWall(1, F + 1.8, 5.55), 0.36, 0.1, placard(['SP-09  VESTIBULE', 'LIFT  ARCHIVE  FLIGHT DECK'])],
    [onWall(-1, F + 1.75, 7.65), 0.32, 0.07, placard(['READING STATIONS  1  2'])],
  ];
  for (const [at, w, h, draw] of signs) {
    const made = art.add(w, h, 1000, draw);
    later.push(() => sticker(bins.decal, at.c, at.u, at.v, w, h, made.uv));
  }
  // The ring frame's plates and lamps, on the vestibule's face of it.
  const face = ROOM.z0 + 0.061;
  for (const s of [-1, 1]) {
    const x = s * 1.225;
    const made = art.add(0.2, 0.09, 1200, placard(['ARCHIVE', 'VOL I - V']));
    later.push(() => sticker(bins.decal, [x, F + 1.5, face], [1, 0, 0], [0, 1, 0], 0.2, 0.09, made.uv));
    disc(bins.dark, [x, F + 1.36, face + 0.001], [0, 0, 1], 0.04, { sides: 12 });
    disc(lens, [x - 0.025, F + 1.36, face + 0.002], [0, 0, 1], 0.013, { sides: 12, colour: rgb(LAMPS.green) });
    disc(lens, [x + 0.025, F + 1.36, face + 0.002], [0, 0, 1], 0.013, { sides: 12, colour: rgb(LAMPS.blue) });
  }
}

// The keyboards' keys and the working drawer's front, on one small canvas the moving parts share.
function movingArt(own) {
  const [W, H] = [1024, 256];
  const kb = [440, 160];
  const dr = [Math.round((DW - 0.008) * 1000), Math.round((DH - 0.008) * 1000)];
  const texture = canvasTex(W, H, (pen) => {
    pen.fillStyle = '#3A3F44';
    pen.fillRect(0, 0, kb[0], kb[1]);
    const rows = [[14, 0], [14, 0.3], [13, 0.5], [12, 0.8], [10, 1.6]];
    const size = kb[0] / 15.4;
    rows.forEach(([count, indent], j) => {
      for (let i = 0; i < count; i += 1) {
        if (j === 4 && i > 4 && i < 9) continue;
        const x = (indent + i * 1.04) * size + 6;
        const y = 8 + j * 30;
        const wide = j === 4 && i === 4 ? size * 5 : size * 0.9;
        pen.fillStyle = i === 0 || i >= count - 1 ? '#BDB6A2' : '#E9E4D6';
        pen.fillRect(x, y, wide, 25);
        pen.fillStyle = '#F7F4EC';
        pen.fillRect(x + 2, y + 2, wide - 4, 17);
      }
    });
    drawerFront(pen, kb[0] + 8, 0, dr[0], dr[1], DRAWER.col, DRAWER.row);
  });
  own.moving = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, metalness: 0.05, emissive: '#FFFFFF', emissiveMap: texture, emissiveIntensity: 0.1 });
  own.keysUV = [0, 1 - kb[1] / H, kb[0] / W, 1];
  own.drawerUV = [(kb[0] + 8) / W, 1 - dr[1] / H, (kb[0] + 8 + dr[0]) / W, 1];
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const zone = zones.vestibule;
  const mats = surfaces();
  const own = { last: null, lidShut: null, focus: false };
  movingArt(own);
  const names = ['lining', 'floor', 'carpet', 'white', 'panel', 'surround', 'velcro', 'rail', 'rib', 'steel', 'dark', 'seat', 'harness', 'gold', 'tape', 'decal'];
  const bins = Object.fromEntries(names.map((name) => [name, bin()]));
  const lens = lensBin();
  const art = sheet();
  const later = [];
  shell(bins, lens);
  hatch(bins, art, later);
  stations(zone, bins, lens, art, later, mats, own);
  catalogue(zone, bins, art, later, mats, own);
  desk(zone, bins, lens);
  fittings(zone, bins, lens, art, later, own);
  const texture = art.finish();
  for (const step of later) step();
  meshes(zone, bins, { ...mats, decal: printed(texture) }, 'vestibule');
  lensMesh(zone, lens, 'sp-vestibule-lenses');
  own.lid = lid(zone, mats);
  for (const at of LAYOUT.lamps.vestibule) lamp(zone, at, LAMPS.white, { power: 4, distance: 6, lens: false });
  // What the owner points at: the archivist's seat, and the drawer, shut or out.
  const [ax, , az] = ARCHIVIST.eye;
  hitBox(zone, 'sp-vestibule-seat', 0.6, 1.1, 0.62, ax - 0.02, F + 0.62, az);
  hitBox(zone, 'sp-vestibule-drawer', 0.42, DH + 0.04, DW + 0.06, CAT.face - 0.15, CAT.high - (DRAWER.row + 0.5) * DH, CAT.z0 + (DRAWER.col + 0.5) * DW);
  return own;
}

///////////////
// The controls
///////////////

const [FROM, TO] = range(DRAWER.col, DRAWER.row);
const VOL = VOLUMES[Math.floor(DRAWER.col / 2)];

export const controls = [
  { id: 'vestibule-seat', part: 'sp-vestibule-seat', kind: 'seat', act: 'sit', label: "Archivist's seat: sit at the catalogue", seat: { eye: ARCHIVIST.eye, look: ARCHIVIST.look, stand: ARCHIVIST.stand } },
  {
    id: 'vestibule-drawer', part: 'sp-vestibule-drawer', kind: 'drawer', seconds: 0.7,
    label: `Card catalogue: VOL ${VOL}, ${FROM}-${TO}`,
    tip: (own) => (own?.open > 0.5 ? `Card catalogue: VOL ${VOL}, ${FROM}-${TO}, out on the archivist's screen` : `Card catalogue: VOL ${VOL}, ${FROM}-${TO}`),
    move: (p, own, state) => {
      if (!own?.drawer) return;
      own.open = smooth(state?.on ? p : 1 - p);
      own.focus = !!state?.on;
      own.drawer.position.x = CAT.face - DRAWER.travel * own.open;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The lid with the lift's pad: open while the pad stands within 1.9 m of the floor (the owner's
// head clear of its swing), shut once it is 2.9 m down. The archivist's keyboard slides out while
// they sit at it; the screens page; the hatch's lamps tell the pad and the lid.
export function idle(t, own, drive = {}, all = {}) {
  if (!own?.lid || !own.screens) return;
  const first = own.last === null;
  const dt = first ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const y = all?.lift?.pad?.position?.y ?? F;
  const shut = smooth(clamp((F - y - 1.9) / 1.0));
  const moving = !first && own.lidShut !== null && Math.abs(shut - own.lidShut) > 1e-5;
  own.lidShut = shut;
  own.lid.rotation.z = LID.open * (1 - shut);
  // The keyboards.
  const f = drive.feet;
  const here = !!(drive.seated && f && (drive.zone ?? 'vestibule') === 'vestibule' && f.x < 0.6 && Math.abs(f.z - ARCHIVIST.eye[2]) < 0.9);
  own.keys.forEach((k, i) => {
    const want = i === 0 ? (here ? 1 : 0.25) : 0.7;
    k.out = k.out === null ? want : k.out + (want - k.out) * Math.min(1, dt * 5);
    k.group.position.x = KEYS.in + (KEYS.out - KEYS.in) * k.out;
  });
  // The screens, redrawn only when their page turns.
  own.screens.forEach((s, i) => {
    const now = shown(i, t, own.focus);
    const key = `${now.vol}:${now.k}`;
    if (key === s.key) return;
    s.key = key;
    redraw(s.mesh, page(now.vol, now.k, i + 1));
  });
  // The hatch's lamps: the pad up (green), the lid open (blue), moving (amber, blinking).
  const [pad, open, going] = own.status;
  const blink = Math.sin(t * 8) > 0;
  pad.material.color.set(LAMPS.green).multiplyScalar(y > F - 0.05 ? 1 : 0.18);
  open.material.color.set(LAMPS.blue).multiplyScalar(shut < 0.01 ? 1 : 0.18);
  going.material.color.set(LAMPS.amber).multiplyScalar((moving || (y > 0.05 && y < F - 0.05)) && blink ? 1 : 0.15);
}

///////////////
// Outside
///////////////

// Nothing is hung round the hull while boarding.
export function cockpit() {
  return {};
}
