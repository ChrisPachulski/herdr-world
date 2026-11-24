// The Manta's hold: the long cargo box in the deep centre body between the inner engines, as a
// small freighter's hold is (frames 26 and 31 to 36). A grey plate deck with two roller tracks
// either side of the aisle, its yellow edge lines and tie-down rings on the half-metre grid; bare
// hoop frames with stringers along them and quilted grey lining pillowed between; a row of red web
// seats folded up against the port wall under their seat rail; the cargo held down along both
// walls with the aisle between kept clear: soft bags stacked on pallets under olive straps (34),
// crates and blue drums chained down with tensioners, three water bladders lying chained in a
// pyramid (33), a yellow case strapped by the seats (32); strip lamps along the roof's shoulders,
// lamps at the foot of the walls and cable trays overhead (31, 32). At the aft end the ramp's inner
// face on its hinge, with treads, roller tracks and hinge knuckles, a red hinge line on the deck
// (26), a yellow cargo net strung across the ramp's head so it reads as closed off (25), and a
// warning lamp over it. At the forward end the bulkhead round the airlock's outer hatch, with the
// ramp lever beside the hatch, a placard, an extinguisher and a lit sign.
//
// The ramp is not a way aboard: cabin.js has one way in from outside, the ladder. From inside its
// opening is a window (userData.outside = 'window') the hangar is seen through once the ramp is
// down; the pane is a box round the ramp's swing behind the opening, so the ramp itself is always
// drawn in front of what it shows, and it is hidden while the ramp is shut. The ramp lever's move
// runs the ramp down or up (own.ramp, 0 shut to 1 down), and manta.js lowers the hull's ramp with
// it while docked; off the berth the ramp is shut.
//
// Everything is in the hull's coordinates (plan.js), which are the room's.
import { THREE, sign, fitFont, std, basic } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { AREAS as PLAN, DOORWAYS as WAYS, HOLD, RAMP, DECK, HATCH, rampTurn } from './plan.js';
import { LAMPS, STENCIL, roomSurfaces, painted, quilt, bin, quad, tri, block, cube, rod, bar, mesh, unit, hitBox } from './kit.js';

export const AREAS = [PLAN.hold];
export const DOORWAYS = [WAYS.outer];

const TAU = Math.PI * 2;
const [X0, X1] = HOLD.x;                            // the walls, starboard and port
const [Z0, Z1] = HOLD.z;                            // the aft end at the ramp's hinge, and the forward bulkhead
const ROOF = HOLD.roof;
const CORNER = 0.6;                                 // the radius of the roof's rounded shoulders
const WALL_TOP = ROOF - CORNER;                     // where the walls turn in to the roof
const HOOPS = [-2.2, -2.8, -3.4, -4.0, -4.6, -5.2, -5.8, -6.4];   // the hoop frames along the hold
const HOOP = { deep: 0.09, wide: 0.06, flange: 0.11 };            // a hoop's depth off the lining, its web and its inner flange
const PILLOW = 0.035;                               // how far the lining swells in between the hoops
const TRACK = 0.72;                                 // |x| of the middle of each roller track
const OUT = 1.08;                                   // how far out the cargo stands: just inside the hoops' flanges
const NET_Z = Z0 + 0.14;                            // the cargo net across the ramp's head
const SHUT = Math.tan(RAMP.shut);                   // how far aft the shut ramp's inner face leans for each metre up
const LEVER = { at: [0.92, DECK + 0.92, Z1 - 0.07], up: 0.55, down: -0.55 };   // the ramp lever's pivot, and its tilt shut and down
const PANE = { aft: -9.5, side: 1.13, top: 3.4, low: -0.1 };     // the window round the ramp's swing behind the opening
const LAMP = { power: 2.1, reach: 4.6 };            // each of the three roof lamps
const STITCH = 2.5;                                 // quilted squares to the lining's metre: about 10 cm diamonds, as frame 32's

///////////////
// Small geometry
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Two unit axes square to `axis` and to each other.
function across(axis) {
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  return [side, cross(side, axis)];
}

// A round tube from a to b, its radius ra at a and rb at b, smooth round its sides.
function tube(into, a, b, ra, rb, sides = 12) {
  const axis = unit(sub(b, a));
  const [side, up] = across(axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [add(a, scale(ring[0], ra)), add(b, scale(ring[0], rb)), add(b, scale(ring[1], rb)), add(a, scale(ring[1], ra))];
    quad(into, corners, unit(add(ring[0], ring[1])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A flat round disc about c, facing `normal`; with `hole`, a ring.
function disc(into, c, r, normal, sides = 12, hole = 0) {
  const [side, up] = across(normal);
  const at = (i, radius) => {
    const t = (i / sides) * TAU;
    return add(c, add(scale(side, Math.cos(t) * radius), scale(up, Math.sin(t) * radius)));
  };
  for (let i = 0; i < sides; i += 1) {
    if (hole > 0) quad(into, [at(i, hole), at(i, r), at(i + 1, r), at(i + 1, hole)], normal);
    else tri(into, c, at(i, r), at(i + 1, r), normal);
  }
}

// A soft bag: a box whose faces swell out between its edges, so it shades as a padded bag does.
// `skip` leaves faces off ('-y' the one it sits on).
function pillow(into, c, half, swell, skip = [], n = 3) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const names = ['x', 'y', 'z'];
  for (let f = 0; f < 3; f += 1) {
    for (const s of [-1, 1]) {
      if (skip.includes(`${s < 0 ? '-' : '+'}${names[f]}`)) continue;
      const normal = scale(axes[f], s);
      const ua = axes[(f + 1) % 3];
      const va = axes[(f + 2) % 3];
      const at = (i, j) => {
        const u = -1 + (2 * i) / n;
        const v = -1 + (2 * j) / n;
        const out = half[f] + swell * (1 - u * u) * (1 - v * v);
        return add(c, add(scale(normal, out), add(scale(ua, u * half[(f + 1) % 3]), scale(va, v * half[(f + 2) % 3]))));
      };
      for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) quad(into, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], normal);
    }
  }
}

// A chain from a to b: links turned a quarter turn each from the last.
function chain(into, a, b, link = 0.05) {
  const way = sub(b, a);
  const long = Math.hypot(...way);
  const axis = unit(way);
  const [one, two] = across(axis);
  const n = Math.max(1, Math.round(long / (link * 0.78)));
  for (let i = 0; i < n; i += 1) {
    const c = add(a, scale(way, (i + 0.5) / n));
    const [w, f] = i % 2 ? [two, one] : [one, two];
    block(into, c, [axis, w, f], [link * 0.5, 0.011, 0.0035]);
  }
}

// A strap along the points, `wide` across, laid flat on faces with these outward normals (one for
// each leg).
function strap(into, points, normals, wide = 0.045, thick = 0.007) {
  for (let i = 0; i < points.length - 1; i += 1) bar(into, points[i], points[i + 1], wide, thick, normals[i]);
}

// A net of straps over a rectangle: from `o`, `w` along u and `h` along v, diamonds `cell` across,
// each strap `wide` and `thick` along `normal`; the border straps `edge` wide.
function net(into, o, u, v, w, h, cell, wide, thick, normal, edge = wide) {
  const at = (s, t) => add(o, add(scale(u, s), scale(v, t)));
  // Each strap a diagonal line s - t = k (rising) or s + t = k (falling), cut to the rectangle.
  const cut = (k, rising) => {
    const pts = [];
    for (const s of [0, w]) {
      const t = rising ? s - k : k - s;
      if (t >= 0 && t <= h) pts.push([s, t]);
    }
    for (const t of [0, h]) {
      const s = rising ? k + t : k - t;
      if (s > 0 && s < w) pts.push([s, t]);
    }
    return pts.length >= 2 ? pts.slice(0, 2) : null;
  };
  for (const rising of [true, false]) {
    const from = rising ? -h : 0;
    const to = rising ? w : w + h;
    for (let k = from + cell / 2; k < to; k += cell) {
      const line = cut(k, rising);
      if (line) bar(into, at(...line[0]), at(...line[1]), wide, thick, normal);
    }
  }
  for (const [a, b] of [[[0, 0], [w, 0]], [[0, h], [w, h]], [[0, 0], [0, h]], [[w, 0], [w, h]]]) bar(into, at(...a), at(...b), edge, thick * 1.4, normal);
}

///////////////
// The hold's section
///////////////

// The hold's section as a line of points round it from the starboard foot of the wall, up, over the
// roof and down to the port foot: [x, y] each, the inward normal of the stretch from each point to
// the next (legs), and the inward normal at each point. Straight walls, rounded shoulders, a flat
// roof. Points 0 to 3 are the starboard wall, 3 to 7 its shoulder, 8 the roof's middle, 9 to 13 the
// port shoulder and 13 to 16 the port wall.
function section() {
  const points = [];
  for (const y of [DECK, DECK + 0.5, DECK + 1.0]) points.push([X0, y]);
  const arc = (cx, a0, a1) => {
    for (let i = 0; i <= 4; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 4;
      points.push([cx + CORNER * Math.cos(a), WALL_TOP + CORNER * Math.sin(a)]);
    }
  };
  arc(X0 + CORNER, Math.PI, Math.PI / 2);
  points.push([0, ROOF]);
  arc(X1 - CORNER, Math.PI / 2, 0);
  for (const y of [DECK + 1.0, DECK + 0.5, DECK]) points.push([X1, y]);
  const legs = points.slice(0, -1).map((p, i) => {
    const q = points[i + 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
  });
  const normals = points.map((_, i) => {
    const a = legs[Math.max(0, i - 1)];
    const b = legs[Math.min(legs.length - 1, i)];
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  });
  return { points, legs, normals };
}
const SECTION = section();
const P = SECTION.points;
// A point of the section at z, set in by `inset` along its normal.
const onWall = (i, z, inset = 0, normal = SECTION.normals[i]) => [P[i][0] + normal[0] * inset, P[i][1] + normal[1] * inset, z];
// The shut ramp's inner face at height y: its z.
const shutZ = (y) => RAMP.hinge[2] + (y - RAMP.hinge[1]) * SHUT;

///////////////
// Painters
///////////////

// Lines of lettering fitted to a plate: [words, share of the height, colour], each kept inside
// `fill` of its width.
function plate(lines, o = {}) {
  return (pen, w, h) => {
    if (o.back) {
      pen.fillStyle = o.back;
      pen.fillRect(0, 0, w, h);
    }
    if (o.edge) {
      pen.strokeStyle = o.edge;
      pen.lineWidth = Math.max(2, h * 0.05);
      pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
    }
    const total = lines.reduce((sum, [, size]) => sum + size * 1.2, 0);
    let y = h * (0.5 - total / 2);
    for (const [words, size, color] of lines) {
      y += h * size * 0.6;
      pen.font = fitFont(pen, words, w * (o.fill ?? 0.84), Math.round(h * size), o.face ?? STENCIL, o.weight ?? 700);
      pen.fillStyle = color;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(words, w / 2, y);
      y += h * size * 0.6;
    }
  };
}

// A crate's stencils, dark on its boards: the registration, what is in it, and two arrows this
// way up.
function crateMarks(words) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = 'rgba(28, 24, 18, 0.85)';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, 'MT-18', w * 0.7, Math.round(h * 0.3), STENCIL, 700);
    pen.fillText('MT-18', w / 2, h * 0.3);
    pen.font = fitFont(pen, words, w * 0.8, Math.round(h * 0.13), STENCIL, 700);
    pen.fillText(words, w / 2, h * 0.58);
    for (const x of [0.25, 0.75]) {
      pen.beginPath();
      pen.moveTo(w * x, h * 0.7);
      pen.lineTo(w * (x + 0.07), h * 0.8);
      pen.lineTo(w * (x + 0.025), h * 0.8);
      pen.lineTo(w * (x + 0.025), h * 0.9);
      pen.lineTo(w * (x - 0.025), h * 0.9);
      pen.lineTo(w * (x - 0.025), h * 0.8);
      pen.lineTo(w * (x - 0.07), h * 0.8);
      pen.closePath();
      pen.fill();
    }
  };
}

// A water bladder's end: a blue ring round the hub and its contents lettered round it in blue.
function bladderEnd(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2;
  pen.strokeStyle = 'rgba(70, 110, 170, 0.9)';
  pen.lineWidth = r * 0.09;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.6, 0, TAU);
  pen.stroke();
  pen.fillStyle = 'rgba(70, 110, 170, 0.9)';
  pen.font = `700 ${Math.round(r * 0.17)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const words = 'POTABLE WATER  -  MT-18  -  POTABLE WATER  -  ';
  for (let i = 0; i < words.length; i += 1) {
    const a = (i / words.length) * TAU - Math.PI / 2;
    pen.save();
    pen.translate(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    pen.rotate(a + Math.PI / 2);
    pen.fillText(words[i], 0, 0);
    pen.restore();
  }
}

// A drum's label: white, a red hazard diamond, its contents.
function drumLabel(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#E9ECE6';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C8261C';
    pen.save();
    pen.translate(w * 0.2, h * 0.5);
    pen.rotate(Math.PI / 4);
    pen.fillRect(-h * 0.24, -h * 0.24, h * 0.48, h * 0.48);
    pen.restore();
    pen.fillStyle = '#1E2226';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, words[0], w * 0.56, Math.round(h * 0.32), STENCIL, 700);
    pen.fillText(words[0], w * 0.64, h * 0.36);
    pen.font = fitFont(pen, words[1], w * 0.56, Math.round(h * 0.2), STENCIL, 700);
    pen.fillText(words[1], w * 0.64, h * 0.72);
  };
}

// The ramp lever's plate: CARGO RAMP, the slot the lever runs in, and UP over DOWN with arrows by
// its two stops.
function leverPlate(pen, w, h) {
  pen.fillStyle = '#20262B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E8C21E';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  pen.fillStyle = '#EEF2F4';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'CARGO RAMP', w * 0.84, Math.round(h * 0.17), STENCIL, 700);
  pen.fillText('CARGO RAMP', w / 2, h * 0.14);
  pen.textAlign = 'left';
  for (const [words, y, dir] of [['UP', 0.36, -1], ['DOWN', 0.86, 1]]) {
    pen.font = fitFont(pen, words, w * 0.3, Math.round(h * 0.13), STENCIL, 700);
    pen.fillText(words, w * 0.62, h * y);
    pen.beginPath();
    pen.moveTo(w * 0.56, h * (y - dir * 0.05));
    pen.lineTo(w * 0.5, h * (y + dir * 0.05));
    pen.lineTo(w * 0.44, h * (y - dir * 0.05));
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#0A0C0E';
  pen.fillRect(w * 0.16, h * 0.32, w * 0.12, h * 0.6);
}

// The floor stencil by the hatch: keep the aisle clear, in yellow.
function aisleStencil(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(227, 181, 34, 0.92)';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'KEEP AISLE CLEAR', w * 0.9, Math.round(h * 0.5), STENCIL, 700);
  pen.fillText('KEEP AISLE CLEAR', w / 2, h / 2);
}

///////////////
// The room
///////////////

// Everything below adds to the heaps of the room's materials, `b`, and the cargo's, `c`; each heap
// is made one mesh at the end.

// The shell: the deck, the lining pillowed between the hoops, the hoops and their flanges, the
// stringers, the kick strip at the foot of each wall, and the jamb round the ramp's opening back to
// where the shut ramp meets it, with a seal strip each side outside the ramp's edges.
function shell(b) {
  cube(b.deck, X1 - X0, 0.08, Z1 - Z0, 0, DECK - 0.04, (Z0 + Z1) / 2, ['-v']);
  const rows = [Z0, ...HOOPS.slice().reverse(), Z1];
  const zs = [];
  for (let i = 0; i < rows.length - 1; i += 1) zs.push([rows[i], 0], [(rows[i] + rows[i + 1]) / 2, PILLOW]);
  zs.push([Z1, 0]);
  for (let i = 0; i < P.length - 1; i += 1) {
    const leg = SECTION.legs[i];
    for (let j = 0; j < zs.length - 1; j += 1) {
      const [za, ia] = zs[j];
      const [zb, ib] = zs[j + 1];
      quad(b.quilt, [onWall(i, za, ia), onWall(i + 1, za, ia), onWall(i + 1, zb, ib), onWall(i, zb, ib)], [leg[0], leg[1], 0]);
    }
  }
  // The hoops: a web standing off the lining and a wider flange on its inner edge. The aft one, at
  // the ramp's opening, and the forward one, at the bulkhead, are heavier.
  for (const [z, k] of [...HOOPS.map((z) => [z, 1]), [Z0 + 0.05, 1.5], [Z1 - 0.05, 1.3]]) {
    for (let i = 0; i < P.length - 1; i += 1) {
      const leg = SECTION.legs[i];
      const up = [leg[0], leg[1], 0];
      const d = HOOP.deep * k;
      bar(b.frame, onWall(i, z, d / 2, leg), onWall(i + 1, z, d / 2, leg), HOOP.wide, d, up);
      bar(b.frame, onWall(i, z, d + 0.008, leg), onWall(i + 1, z, d + 0.008, leg), HOOP.flange * k, 0.016, up);
    }
  }
  for (const i of [1, 2, 3, 5, 7, 9, 11, 13, 14, 15]) bar(b.frame, onWall(i, Z0 + 0.02, 0.03), onWall(i, Z1 - 0.02, 0.03), 0.04, 0.05, [...SECTION.normals[i], 0]);
  for (const side of [-1, 1]) cube(b.dark, 0.04, 0.12, Z1 - Z0, side * (X1 - 0.02), DECK + 0.06, (Z0 + Z1) / 2);
  const back = (y) => Math.min(Z0, shutZ(y) + 0.01);
  for (let i = 0; i < P.length - 1; i += 1) {
    const leg = SECTION.legs[i];
    quad(b.seal, [onWall(i, Z0), onWall(i + 1, Z0), onWall(i + 1, back(P[i + 1][1])), onWall(i, back(P[i][1]))], [leg[0], leg[1], 0]);
  }
  for (const side of [-1, 1]) {
    const x0 = side * (RAMP.half + 0.005);
    const x1 = side * X1;
    const top = WALL_TOP + Math.sqrt(CORNER * CORNER - (RAMP.half - (X1 - CORNER)) ** 2);
    const z = (y) => shutZ(y) + 0.012;
    quad(b.seal, [[x0, DECK, z(DECK)], [x1, DECK, z(DECK)], [x1, top, z(top)], [x0, top, z(top)]], [0, 0, 1]);
  }
}

// The deck's fittings: the two roller tracks, the tie-down rings on the half-metre grid in their
// round cups, the aisle's yellow edges, the red hinge line and corner marks at the ramp's foot,
// and the hinge's fixed knuckles along the deck's aft edge.
function deck(b) {
  const y = DECK;
  for (const side of [-1, 1]) {
    const x = side * TRACK;
    quad(b.channel, [[x - 0.065, y + 0.002, Z0 + 0.05], [x + 0.065, y + 0.002, Z0 + 0.05], [x + 0.065, y + 0.002, Z1 - 0.15], [x - 0.065, y + 0.002, Z1 - 0.15]], [0, 1, 0]);
    for (const dx of [-0.065, 0.065]) bar(b.steel, [x + dx, y + 0.017, Z0 + 0.05], [x + dx, y + 0.017, Z1 - 0.15], 0.018, 0.034);
    for (let z = Z0 + 0.15; z < Z1 - 0.2; z += 0.2) rod(b.steel, [x - 0.055, y + 0.022, z], [x + 0.055, y + 0.022, z], 0.021, 6);
  }
  for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) {
    for (let z = -2.25; z > Z0 + 0.2; z -= 0.5) {
      disc(b.dark, [x, y + 0.002, z], 0.06, [0, 1, 0], 8);
      disc(b.ring, [x, y + 0.012, z], 0.045, [0, 1, 0], 8, 0.032);
      tube(b.ring, [x, y + 0.002, z], [x, y + 0.012, z], 0.045, 0.045, 8);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * HOLD.aisle;
    quad(b.aisle, [[x - 0.02, y + 0.003, Z0 + 0.3], [x + 0.02, y + 0.003, Z0 + 0.3], [x + 0.02, y + 0.003, Z1 - 0.1], [x - 0.02, y + 0.003, Z1 - 0.1]], [0, 1, 0]);
  }
  quad(b.red, [[-RAMP.half, y + 0.003, Z0 + 0.02], [RAMP.half, y + 0.003, Z0 + 0.02], [RAMP.half, y + 0.003, Z0 + 0.08], [-RAMP.half, y + 0.003, Z0 + 0.08]], [0, 1, 0]);
  for (const side of [-1, 1]) {
    const x = side * 0.95;
    const inward = x - side * 0.25;
    quad(b.red, [[x - 0.03, y + 0.003, Z0 + 0.22], [x + 0.03, y + 0.003, Z0 + 0.22], [x + 0.03, y + 0.003, Z0 + 0.5], [x - 0.03, y + 0.003, Z0 + 0.5]], [0, 1, 0]);
    quad(b.red, [[Math.min(x, inward), y + 0.003, Z0 + 0.22], [Math.max(x, inward), y + 0.003, Z0 + 0.22], [Math.max(x, inward), y + 0.003, Z0 + 0.28], [Math.min(x, inward), y + 0.003, Z0 + 0.28]], [0, 1, 0]);
  }
  const [, hy, hz] = RAMP.hinge;
  for (const x of [-1.0, -0.4, 0.2, 0.8]) tube(b.steel, [x - 0.1, hy, hz], [x + 0.1, hy, hz], 0.045, 0.045, 10);
  cube(b.dark, RAMP.half * 2 + 0.1, 0.06, 0.06, 0, hy - 0.045, hz + 0.03);
}

// The roof: strip lamps in housings along both shoulders between the hoops, cable trays with their
// cable runs either side of the middle, and lamps low at the foot of the walls where they are clear
// of the cargo.
function roof(b) {
  const bays = [Z1, ...HOOPS, Z0];
  for (let i = 0; i < bays.length - 1; i += 1) {
    const z = (bays[i] + bays[i + 1]) / 2;
    for (const at of [6, 10]) {
      const n = SECTION.normals[at];
      const up = [n[0], n[1], 0];
      bar(b.frame, onWall(at, z - 0.22, 0.04), onWall(at, z + 0.22, 0.04), 0.1, 0.05, up);
      bar(b.lamp, onWall(at, z - 0.2, 0.066), onWall(at, z + 0.2, 0.066), 0.065, 0.006, up);
    }
  }
  for (const x of [-0.3, 0.3]) {
    bar(b.steel, [x, ROOF - 0.1, Z0 + 0.15], [x, ROOF - 0.1, Z1 - 0.1], 0.14, 0.02);
    for (const dx of [-0.04, 0, 0.04]) rod(b.cable, [x + dx, ROOF - 0.075, Z0 + 0.15], [x + dx, ROOF - 0.075, Z1 - 0.1], 0.013, 5);
    for (const z of HOOPS) bar(b.steel, [x, ROOF - 0.1, z], [x, ROOF, z], 0.02, 0.02, [1, 0, 0]);
  }
  for (const [x, z] of [[X1, -2.5], [X1, -3.7], [X0, -4.7], [X1, -6.85], [X0, -6.85]]) {
    const s = Math.sign(x);
    cube(b.frame, 0.06, 0.1, 0.34, x - s * 0.07, DECK + 0.2, z);
    quad(b.lamp, [[x - s * 0.101, DECK + 0.165, z - 0.15], [x - s * 0.101, DECK + 0.235, z - 0.15], [x - s * 0.101, DECK + 0.235, z + 0.15], [x - s * 0.101, DECK + 0.165, z + 0.15]], [-s, 0, 0]);
  }
}

// The red web seats folded up against the port wall from just aft of the bulkhead: the seat rail
// along the wall, the red web net of their backs, each seat's pan standing on edge before it with
// its tube frame and folded legs, and a lap belt hanging from it.
function seats(b) {
  const x = X1 - HOOP.deep - 0.03;                  // the seat rail and the back net, just inside the hoops
  const z0 = -4.35;
  const z1 = -2.35;
  const low = DECK + 0.42;
  const high = DECK + 0.98;
  rod(b.steel, [x, high, z0], [x, high, z1], 0.018, 8);
  rod(b.steel, [x, low, z0], [x, low, z1], 0.014, 8);
  net(b.web, [x - 0.005, low, z0], [0, 0, 1], [0, 1, 0], z1 - z0, high - low, 0.13, 0.026, 0.006, [-1, 0, 0], 0.04);
  const n = 4;
  const each = (z1 - z0) / n;
  for (let i = 0; i < n; i += 1) {
    const za = z0 + each * i + 0.03;
    const zb = za + each - 0.06;
    const px = x - 0.07;
    cube(b.web, 0.025, 0.4, zb - za, px, low + 0.22, (za + zb) / 2);
    rod(b.steel, [px - 0.02, low + 0.42, za], [px - 0.02, low + 0.42, zb], 0.014, 6);
    for (const z of [za, zb]) {
      rod(b.steel, [px - 0.02, low + 0.02, z], [px - 0.02, low + 0.42, z], 0.012, 6);
      rod(b.steel, [px - 0.045, low + 0.06, z], [px - 0.045, low + 0.38, z], 0.01, 6);
    }
    const zc = (za + zb) / 2;
    strap(b.belt, [[px - 0.03, low + 0.4, zc - 0.08], [px - 0.03, low + 0.16, zc - 0.1]], [[-1, 0, 0]], 0.035, 0.005);
    cube(b.steel, 0.012, 0.05, 0.045, px - 0.035, low + 0.14, zc - 0.1);
  }
  for (const z of [z0, z1]) bar(b.steel, [x, low - 0.02, z], [x, high + 0.02, z], 0.04, 0.03, [-1, 0, 0]);
}

// One stack of soft bags on a low pallet against the wall on `side` (-1 starboard, 1 port), from z0
// forward, `rows` along the hold and `high` deep: each bag with its own olive handle straps and a
// pale label pocket, the stack strapped down over its top and its aisle face to the rings.
function bags(b, c, side, z0, rows, high) {
  const half = [0.25, 0.2, 0.2];
  const xc = side * (OUT - half[0]);
  const zEnd = z0 + rows * 0.42;
  cube(c.pallet, half[0] * 2 + 0.04, 0.06, zEnd - z0 + 0.04, xc, DECK + 0.03, (z0 + zEnd) / 2);
  for (const dx of [-1, 1]) cube(c.pallet, 0.02, 0.03, zEnd - z0 + 0.06, xc + dx * (half[0] + 0.03), DECK + 0.075, (z0 + zEnd) / 2);
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k < high; k += 1) {
      const at = [xc, DECK + 0.06 + half[1] + k * 0.4, z0 + 0.21 + r * 0.42];
      pillow(c.bag, at, half, 0.03, k === 0 ? ['-y'] : []);
      const face = at[0] - side * (half[0] + 0.03);
      strap(b.strap, [[face, at[1] - half[1], at[2] + 0.06], [face, at[1] + half[1], at[2] + 0.06]], [[-side, 0, 0]], 0.035, 0.008);
      strap(b.strap, [[face, at[1] + 0.06, at[2] - half[2]], [face, at[1] + 0.06, at[2] + half[2]]], [[-side, 0, 0]], 0.035, 0.008);
      cube(b.label, 0.005, 0.08, 0.1, face - side * 0.004, at[1] - 0.08, at[2] - 0.09);
      cube(b.steel, 0.01, 0.035, 0.03, face - side * 0.006, at[1] + 0.06, at[2] + 0.06);
    }
  }
  const top = DECK + 0.06 + high * 0.4 + 0.035;
  const aisle = xc - side * (half[0] + 0.04);
  for (let r = 0; r < rows; r += 1) {
    const z = z0 + 0.21 + r * 0.42 - 0.08;
    strap(b.strap, [[side * 0.5, DECK + 0.012, z], [aisle, DECK + 0.25, z], [aisle, top, z], [side * OUT, top, z]], [[-side, 1, 0], [-side, 0, 0], [0, 1, 0]], 0.05, 0.008);
    cube(b.steel, 0.02, 0.09, 0.07, aisle - side * 0.012, DECK + 0.55, z);
  }
}

// A crate, w across the hold, h high, d along it, at [x, y, z] (y its foot): boards, a darker
// batten along every edge, and its stencils on the aisle face.
function crate(b, c, zone, w, h, d, at, words, side) {
  const [x, y, z] = at;
  cube(c.crate, w, h, d, x, y + h / 2, z);
  const t = 0.035;
  const e = 0.006;
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      cube(b.batten, w + 2 * e, t, t, x, y + h / 2 + q * (h / 2 - t / 2 + e), z + s * (d / 2 - t / 2 + e));
      cube(b.batten, t, h + 2 * e, t, x + s * (w / 2 - t / 2 + e), y + h / 2, z + q * (d / 2 - t / 2 + e));
      cube(b.batten, t, t, d + 2 * e, x + s * (w / 2 - t / 2 + e), y + h / 2 + q * (h / 2 - t / 2 + e), z);
    }
  }
  sign(zone, d * 0.8, h * 0.8, crateMarks(words), { x: x - side * (w / 2 + 0.008), y: y + h / 2, z, ry: -side * Math.PI / 2, ppm: 260, transparent: true });
}

// A blue drum standing at [x, z]: its body, two rolling hoops, the top's rim and bung, and a label
// on its aisle side.
function drum(b, c, zone, x, z, side, words) {
  const r = 0.27;
  const h = 0.88;
  tube(c.drum, [x, DECK, z], [x, DECK + h, z], r, r, 16);
  disc(c.drum, [x, DECK + h - 0.012, z], r - 0.01, [0, 1, 0], 16);
  for (const k of [0.33, 0.66]) tube(b.drumRim, [x, DECK + h * k - 0.015, z], [x, DECK + h * k + 0.015, z], r + 0.012, r + 0.012, 16);
  tube(b.drumRim, [x, DECK + h - 0.02, z], [x, DECK + h + 0.01, z], r + 0.005, r + 0.005, 16);
  tube(b.steel, [x + 0.12, DECK + h - 0.012, z + 0.05], [x + 0.12, DECK + h + 0.008, z + 0.05], 0.03, 0.03, 8);
  disc(b.steel, [x + 0.12, DECK + h + 0.008, z + 0.05], 0.03, [0, 1, 0], 8);
  sign(zone, 0.22, 0.14, drumLabel(words), { x: x - side * (r + 0.004), y: DECK + h * 0.5, z, ry: -side * Math.PI / 2, ppm: 600 });
}

// A water bladder lying across the hold on the port side, its axis along x, at [y, z] of its
// middle: a fat soft cylinder with rounded ends, the aisle end's bronze hub plate and boss, and its
// lettering. Returns the boss, where its chains are shackled.
function bladder(b, c, zone, y, z) {
  const r = 0.36;
  const [xa, xb] = [OUT - 0.55, OUT];
  tube(c.bladder, [xa + 0.06, y, z], [xb - 0.06, y, z], r, r, 18);
  tube(c.bladder, [xa, y, z], [xa + 0.06, y, z], r - 0.06, r, 18);
  tube(c.bladder, [xb - 0.06, y, z], [xb, y, z], r, r - 0.06, 18);
  disc(c.bladder, [xa, y, z], r - 0.06, [-1, 0, 0], 18);
  for (const x of [xa + 0.1, xb - 0.12]) tube(b.stain, [x, y, z], [x + 0.05, y, z], r + 0.004, r + 0.004, 18);
  disc(b.hub, [xa - 0.006, y, z], 0.17, [-1, 0, 0], 16);
  tube(b.hub, [xa - 0.05, y, z], [xa - 0.006, y, z], 0.055, 0.07, 10);
  disc(b.steel, [xa - 0.05, y, z], 0.055, [-1, 0, 0], 10);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    cube(b.steel, 0.012, 0.022, 0.022, xa - 0.012, y + Math.cos(a) * 0.13, z + Math.sin(a) * 0.13);
  }
  sign(zone, 0.62, 0.62, bladderEnd, { x: xa - 0.003, y, z, ry: -Math.PI / 2, ppm: 400, transparent: true });
  return [xa - 0.05, y, z];
}

// A tensioner on a chain at `at`, along the chain's way: a steel body with its lever and red grip.
function tensioner(b, at, way) {
  const axis = unit(way);
  const [one, two] = across(axis);
  block(b.steel, at, [axis, one, two], [0.08, 0.018, 0.018]);
  bar(b.steel, add(at, scale(one, 0.025)), add(add(at, scale(axis, 0.07)), scale(one, 0.08)), 0.015, 0.012, two);
  block(b.red, add(add(at, scale(axis, 0.07)), scale(one, 0.08)), [axis, one, two], [0.025, 0.012, 0.012]);
}

// A chain from `a` down to the floor ring at `ring`, with its tensioner most of the way down and
// the hook into the ring.
function chainDown(b, a, ring) {
  const end = [ring[0], DECK + 0.02, ring[2]];
  chain(b.chain, a, lerp(a, end, 0.64));
  tensioner(b, lerp(a, end, 0.72), sub(end, a));
  chain(b.chain, lerp(a, end, 0.8), end);
  bar(b.steel, end, add(end, [0, 0.03, 0]), 0.02, 0.012, [1, 0, 0]);
}

// Every piece of cargo, held down along both walls with the aisle (|x| under HOLD.aisle) clear.
// Starboard, from forward: a stack of soft bags, two crates with a smaller one on top under
// chains, three blue drums banded and chained. Port: the yellow case by the folded seats, three
// water bladders chained in a pyramid, and a second stack of bags.
function cargo(b, c, zone) {
  const S = -1;
  bags(b, c, S, -3.15, 2, 3);
  const cx = S * (OUT - 0.29);
  crate(b, c, zone, 0.58, 0.55, 0.55, [cx, DECK, -3.68], 'SPARES - 84 KG', S);
  crate(b, c, zone, 0.58, 0.55, 0.55, [cx, DECK, -4.28], 'TOOLS - 61 KG', S);
  crate(b, c, zone, 0.5, 0.42, 0.62, [cx + S * 0.02, DECK + 0.55, -3.98], 'GALLEY STORES', S);
  for (const [z, ring] of [[-3.5, -3.25], [-4.46, -4.75]]) {
    const top = DECK + 0.565;
    chain(b.chain, [S * 0.53, top, z], [S * OUT, top, z]);
    chainDown(b, [S * 0.53, top, z], [S * 0.5, DECK, ring]);
  }
  chain(b.chain, [S * 0.6, DECK + 0.985, -3.98], [S * OUT, DECK + 0.985, -3.98]);
  chainDown(b, [S * 0.6, DECK + 0.985, -3.98], [S * 0.5, DECK, -4.25]);
  const dx = S * (OUT - 0.27);
  [-5.05, -5.62, -6.19].forEach((z, i) => drum(b, c, zone, dx, z, S, i === 1 ? ['COOLANT', 'MT-18  200 L'] : ['LUBE OIL', 'MT-18  200 L']));
  const band = DECK + 0.44;
  strap(b.strap, [[dx - S * 0.285, band, -4.78], [dx - S * 0.285, band, -6.46]], [[-S, 0, 0]], 0.06, 0.01);
  for (const z of [-4.78, -6.46]) strap(b.strap, [[dx - S * 0.285, band, z], [S * OUT, band, z]], [[0, 0, Math.sign(z + 5.62)]], 0.06, 0.01);
  cube(b.steel, 0.02, 0.1, 0.08, dx - S * 0.3, band, -5.34);
  for (const [z, ring] of [[-5.05, -4.75], [-6.19, -6.25]]) chainDown(b, [dx - S * 0.2, DECK + 0.88, z], [S * 0.5, DECK, ring]);

  cube(c.kase, 0.32, 0.3, 0.46, 0.86, DECK + 0.15, -3.0);
  bar(b.dark, [0.69, DECK + 0.2, -3.12], [0.69, DECK + 0.2, -2.88], 0.03, 0.02, [-1, 0, 0]);
  for (const z of [-3.15, -2.85]) cube(b.steel, 0.012, 0.04, 0.04, 0.699, DECK + 0.25, z);
  strap(b.strap, [[0.5, DECK + 0.012, -3.0], [0.69, DECK + 0.3, -3.0], [0.69, DECK + 0.31, -3.0], [1.04, DECK + 0.31, -3.0]], [[-1, 1, 0], [-1, 0, 0], [0, 1, 0]], 0.045, 0.008);
  const hubs = [bladder(b, c, zone, DECK + 0.36, -4.75), bladder(b, c, zone, DECK + 0.36, -5.5), bladder(b, c, zone, DECK + 0.36 + 0.615, -5.125)];
  chainDown(b, hubs[0], [0.5, DECK, -4.25]);
  chainDown(b, hubs[1], [0.5, DECK, -6.25]);
  chainDown(b, hubs[2], [0.5, DECK, -4.25]);
  chainDown(b, hubs[2], [0.5, DECK, -5.75]);
  chain(b.chain, hubs[0], hubs[2]);
  chain(b.chain, hubs[1], hubs[2]);
  bags(b, c, 1, -6.75, 2, 3);
}

// The forward bulkhead round the airlock's outer hatch: quilted, cut round the hatch's frame, with
// a stiffener either side of it; the ramp lever and its plate on the port side; a placard, the
// extinguisher in its bracket and a lit AIRLOCK sign on the starboard side; KEEP AISLE CLEAR on the
// deck before it.
function bulkhead(zone, b, r, lining, steel) {
  const half = HATCH.wide / 2 + HATCH.frame;
  const top = DECK + HATCH.tall + HATCH.frame - half;
  const shape = new THREE.Shape();
  shape.moveTo(-half, DECK);
  for (const [x, y] of P) shape.lineTo(x, y);
  shape.lineTo(half, DECK);
  shape.lineTo(half, top);
  shape.absarc(0, top, half, 0, Math.PI, false);
  shape.lineTo(-half, DECK);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), lining);
  wall.rotation.y = Math.PI;
  wall.position.z = Z1 - 0.006;
  wall.name = 'hold-bulkhead';
  zone.add(wall);
  for (const side of [-1, 1]) bar(b.frame, [side * (half + 0.06), DECK, Z1 - 0.03], [side * (half + 0.06), DECK + 2.0, Z1 - 0.03], 0.05, 0.06, [0, 0, -1]);
  // The ramp lever: a striped backing plate, the lettered plate, the lamps by its stops (green
  // shut, amber down) and the lever itself on its pivot.
  const [lx, ly, lz] = LEVER.at;
  cube(b.stripes, 0.3, 0.42, 0.012, lx, ly + 0.02, Z1 - 0.018);
  cube(b.dark, 0.24, 0.36, 0.04, lx, ly + 0.02, Z1 - 0.04);
  sign(zone, 0.22, 0.32, leverPlate, { x: lx, y: ly + 0.02, z: Z1 - 0.061, ry: Math.PI, ppm: 500 });
  const lamps = {};
  for (const [name, color, dy] of [['shut', '#5BFF8E', 0.065], ['down', '#FFB22E', -0.095]]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.016), basic(color, { fog: false }));
    lens.position.set(lx + 0.03, ly + dy, Z1 - 0.068);
    zone.add(lens);
    lamps[name] = { lens, color: new THREE.Color(color), dark: new THREE.Color(color).multiplyScalar(0.18) };
  }
  const lever = hinge(zone, lx + 0.055, ly - 0.018, lz);
  const arm = bin();
  bar(arm, [0, 0, 0], [0, 0, -0.17], 0.02, 0.02);
  cube(arm, 0.05, 0.05, 0.03, 0, 0, 0);
  mesh(lever, arm, steel);
  const grip = bin();
  tube(grip, [-0.04, 0, -0.17], [0.04, 0, -0.17], 0.02, 0.02, 10);
  disc(grip, [-0.04, 0, -0.17], 0.02, [-1, 0, 0], 10);
  disc(grip, [0.04, 0, -0.17], 0.02, [1, 0, 0], 10);
  mesh(lever, grip, r.red);
  hitBox(zone, 'hold-ramp-lever', 0.32, 0.46, 0.3, lx, ly + 0.02, Z1 - 0.15);
  sign(zone, 0.42, 0.26, plate([['CARGO HOLD', 0.26, '#1E2226'], ['MAX FLOOR LOAD 1200 KG/M2', 0.12, '#1E2226'], ['TIE DOWN ALL CARGO', 0.12, '#C8261C']], { back: '#E9ECE6', edge: '#1E2226' }), { x: -0.88, y: DECK + 1.62, z: Z1 - 0.012, ry: Math.PI, ppm: 500 });
  const ex = -0.88;
  const ez = Z1 - 0.13;
  tube(b.red, [ex, DECK + 0.45, ez], [ex, DECK + 0.98, ez], 0.075, 0.075, 12);
  tube(b.red, [ex, DECK + 0.98, ez], [ex, DECK + 1.04, ez], 0.075, 0.04, 12);
  tube(b.dark, [ex, DECK + 1.04, ez], [ex, DECK + 1.1, ez], 0.03, 0.03, 8);
  bar(b.dark, [ex, DECK + 1.1, ez], [ex + 0.1, DECK + 1.12, ez], 0.025, 0.012, [0, 0, -1]);
  rod(b.dark, [ex - 0.02, DECK + 1.06, ez], [ex - 0.12, DECK + 0.62, Z1 - 0.2], 0.012, 6);
  for (const y of [DECK + 0.6, DECK + 0.9]) bar(b.steel, [ex - 0.09, y, Z1 - 0.05], [ex + 0.09, y, Z1 - 0.05], 0.03, 0.1, [0, 1, 0]);
  sign(zone, 0.3, 0.09, plate([['AIRLOCK', 0.62, '#E6FFF2']], { back: '#0E3B2A' }), { x: -0.88, y: DECK + 2.05, z: Z1 - 0.012, ry: Math.PI, ppm: 500 });
  sign(zone, 0.9, 0.22, aisleStencil, { x: 0, y: DECK + 0.004, z: Z1 - 0.55, rx: -Math.PI / 2, ppm: 300, transparent: true });
  return { lever, lamps };
}

// The ramp's inner face on its hinge: the deck plate, the treads across it between the roller
// tracks carried on from the deck's, the yellow kerbs along its sides, a red line at its hinge, the
// knuckles on the hinge line and the toe plates at its far end. Built along +y from the hinge, the
// inner face toward +z, as the hull's ramp is; turned by rampTurn.
function ramp(zone, r, metal, channel) {
  const turn = hinge(zone, ...RAMP.hinge);
  const leaf = bin();
  cube(leaf, RAMP.half * 2, RAMP.long, 0.1, 0, RAMP.long / 2, -0.05);
  mesh(turn, leaf, r.hdeck, 'hold-ramp-leaf');
  const steel = bin();
  const yellow = bin();
  const red = bin();
  const dark = bin();
  for (let y = 0.3; y < RAMP.long - 0.15; y += 0.2) {
    for (const [a, b] of [[-0.98, -TRACK - 0.09], [-TRACK + 0.09, TRACK - 0.09], [TRACK + 0.09, 0.98]]) bar(steel, [a, y, 0.014], [b, y, 0.014], 0.03, 0.028, [0, 0, 1]);
  }
  for (const side of [-1, 1]) {
    const x = side * TRACK;
    quad(dark, [[x - 0.065, 0.1, 0.002], [x + 0.065, 0.1, 0.002], [x + 0.065, RAMP.long - 0.1, 0.002], [x - 0.065, RAMP.long - 0.1, 0.002]], [0, 0, 1]);
    for (const dx of [-0.065, 0.065]) bar(steel, [x + dx, 0.1, 0.017], [x + dx, RAMP.long - 0.1, 0.017], 0.018, 0.034, [0, 0, 1]);
    for (let y = 0.2; y < RAMP.long - 0.1; y += 0.2) rod(steel, [x - 0.055, y, 0.022], [x + 0.055, y, 0.022], 0.021, 6);
    bar(yellow, [side * (RAMP.half - 0.04), 0.05, 0.03], [side * (RAMP.half - 0.04), RAMP.long - 0.02, 0.03], 0.08, 0.06, [0, 0, 1]);
  }
  quad(red, [[-RAMP.half + 0.1, 0.1, 0.003], [RAMP.half - 0.1, 0.1, 0.003], [RAMP.half - 0.1, 0.16, 0.003], [-RAMP.half + 0.1, 0.16, 0.003]], [0, 0, 1]);
  for (const x of [-0.7, -0.1, 0.5]) tube(steel, [x - 0.1, 0, 0], [x + 0.1, 0, 0], 0.045, 0.045, 10);
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) cube(steel, 0.36, 0.16, 0.025, x, RAMP.long - 0.06, 0.012);
  mesh(turn, steel, metal);
  mesh(turn, yellow, r.aisle);
  mesh(turn, red, r.red);
  mesh(turn, dark, channel);
  return turn;
}

// The cargo net across the ramp's head, tied off to the aft hoop at its sides, hooked to the deck
// along its foot, with ratchets on its top strap.
function cargoNet(b) {
  const w = RAMP.half * 2 + 0.06;
  const h = 1.72;
  net(b.net, [-w / 2, DECK + 0.04, NET_Z], [1, 0, 0], [0, 1, 0], w, h, 0.24, 0.03, 0.012, [0, 0, 1], 0.05);
  for (const x of [-w / 2, -w / 4, 0, w / 4, w / 2]) bar(b.steel, [x, DECK + 0.005, NET_Z], [x, DECK + 0.05, NET_Z], 0.025, 0.02, [0, 0, 1]);
  for (const side of [-1, 1]) {
    for (const y of [DECK + 0.6, DECK + 1.2, DECK + h]) bar(b.steel, [side * w / 2, y, NET_Z], [side * (X1 - 0.08), y, NET_Z + 0.02], 0.02, 0.015, [0, 0, 1]);
  }
  for (const x of [-0.5, 0.5]) cube(b.steel, 0.1, 0.05, 0.035, x, DECK + h + 0.04, NET_Z + 0.015);
  // The far end lit (frame 34): a lamp bar across the roof and a lit strip up each jamb, so the ramp's
  // face behind the net is washed pale and the yellow net reads against it.
  const zl = Z0 + 0.3;
  bar(b.frame, [-RAMP.half, ROOF - 0.05, zl], [RAMP.half, ROOF - 0.05, zl], 0.14, 0.05, [0, -1, 0]);
  bar(b.lamp, [-RAMP.half + 0.05, ROOF - 0.078, zl], [RAMP.half - 0.05, ROOF - 0.078, zl], 0.09, 0.006, [0, -1, 0]);
  for (const side of [-1, 1]) {
    const x = side * (RAMP.half + 0.03);
    bar(b.lamp, [x, DECK + 0.3, Z0 + 0.1], [x, DECK + h, Z0 + 0.1], 0.05, 0.006, [-side, 0, 0]);
  }
}

// The warning lamp over the ramp's opening: lit amber while the ramp is down, blinking as it moves.
function beacon(zone, b) {
  cube(b.dark, 0.16, 0.06, 0.12, 0, ROOF - 0.04, Z0 + 0.12);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 12), basic('#FFB22E', { fog: false }));
  lens.position.set(0, ROOF - 0.11, Z0 + 0.12);
  zone.add(lens);
  return { lens, color: new THREE.Color('#FFB22E'), dark: new THREE.Color('#4A3208') };
}

// The window the hangar is seen through once the ramp is down: a box round the ramp's swing behind
// the opening, open toward the hold, so the ramp is always drawn in front of it.
function rampWindow(zone) {
  const into = bin();
  const { aft, side, top, low } = PANE;
  const z = Z0 + 0.01;
  quad(into, [[-side, low, aft], [side, low, aft], [side, top, aft], [-side, top, aft]], [0, 0, 1]);
  for (const s of [-1, 1]) quad(into, [[s * side, low, z], [s * side, low, aft], [s * side, top, aft], [s * side, top, z]], [-s, 0, 0]);
  quad(into, [[-side, top, z], [side, top, z], [side, top, aft], [-side, top, aft]], [0, -1, 0]);
  quad(into, [[-side, low, z], [side, low, z], [side, low, aft], [-side, low, aft]], [0, 1, 0]);
  const pane = mesh(zone, into, basic('#7E8C96', { side: THREE.DoubleSide }), 'hold-ramp-window');
  pane.userData.outside = 'window';
  pane.visible = false;
  return pane;
}

// The hold and everything in it, into its zone. Returns what idle moves, and `ramp`, how far the
// ramp is down, 0 to 1, which manta.js lowers the hull's ramp to.
export function build({ zones }) {
  const zone = zones.hold;
  const r = roomSurfaces();
  // Bright metal lit by the room's lamps rather than by reflections the room does not have.
  const steel = std('#A3ABB0', { rough: 0.45, metal: 0.35 });
  // The lining's quilting at its own, finer scale than the kit's metre.
  const lining = painted(quilt, [128, 128], { rough: 0.95, metal: 0, metre: true });
  lining.map.repeat.set(STITCH, STITCH);
  const materials = {
    deck: r.hdeck, quilt: lining, frame: r.frame, dark: r.dark, steel, ring: r.ring, chain: std('#A89C7E', { rough: 0.5, metal: 0.35 }),
    strap: r.strap, web: r.web, aisle: r.aisle, red: r.red, lamp: r.lit(LAMPS.hold), stripes: r.stripes,
    seal: std('#2A2F33', { rough: 0.8, metal: 0.2 }),
    cable: std('#2E3236', { rough: 0.7, metal: 0.1 }),
    belt: std('#C9BFA4', { rough: 0.95, metal: 0 }),
    label: std('#DDE8F0', { rough: 0.8, metal: 0 }),
    batten: std('#5A4C35', { rough: 0.85, metal: 0 }),
    drumRim: std('#335A73', { rough: 0.45, metal: 0.45 }),
    hub: std('#A47A3C', { rough: 0.4, metal: 0.65 }),
    net: std('#D8B02A', { rough: 0.9, metal: 0 }),
    stain: std('#B89466', { rough: 0.95, metal: 0 }),
    channel: std('#3A4044', { rough: 0.7, metal: 0.3 }),
  };
  // The cargo's own bodies, each heap a mesh named hold-cargo-<name>.
  const loads = { pallet: steel, bag: std('#CFCABA', { rough: 0.95, metal: 0 }), crate: r.crate, drum: r.drum, bladder: std('#DCD5C2', { rough: 0.9, metal: 0 }), kase: r.yellow };
  const b = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const c = Object.fromEntries(Object.keys(loads).map((name) => [name, bin()]));
  shell(b);
  deck(b);
  roof(b);
  seats(b);
  cargo(b, c, zone);
  const fore = bulkhead(zone, b, r, lining, steel);
  cargoNet(b);
  const warn = beacon(zone, b);
  for (const [name, into] of Object.entries(c)) mesh(zone, into, loads[name], `hold-cargo-${name}`);
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `hold-${name}`);
  const turn = ramp(zone, r, steel, materials.channel);
  const glass = rampWindow(zone);
  for (const z of [-2.6, -4.5, -6.75]) {
    const lamp = new THREE.PointLight(LAMPS.hold, z < -6 ? LAMP.power * 1.7 : LAMP.power, LAMP.reach, 1.4);
    lamp.position.set(0, ROOF - 0.3, z);
    zone.add(lamp);
  }
  const own = { ramp: 0, turn, glass, lever: fore.lever, lamps: fore.lamps, warn, count: 0, p: 0, from: 0, to: 0, flying: false, t: 0 };
  pose(own, 0);
  return own;
}

// The hold's parts as the ramp stands: the ramp turned, the window shown only while it is open,
// the lever at its stop, the lever's lamps, and the warning lamp lit (blinking while it moves).
function pose(own, t) {
  const k = own.ramp;
  const open = k > 0.002;
  const lit = open && (k > 0.998 || (t * 2.5) % 1 < 0.6);
  own.turn.rotation.x = rampTurn(k);
  own.glass.visible = open;
  own.lever.rotation.x = LEVER.up + (LEVER.down - LEVER.up) * k;
  own.lamps.shut.lens.material.color.copy(open ? own.lamps.shut.dark : own.lamps.shut.color);
  own.lamps.down.lens.material.color.copy(lit ? own.lamps.down.color : own.lamps.down.dark);
  own.warn.lens.material.color.copy(lit ? own.warn.color : own.warn.dark);
}

// The ramp lever: each pull runs the ramp from where it stands down, or up, over `seconds`; off
// the berth it stays shut. A pull that comes while the last is still running takes over from where
// the ramp has got to.
function pull(p, own, state) {
  if (!own?.turn) return;
  if (own.count !== state.count) {
    own.count = state.count;
    own.p = 0;
    own.from = own.ramp;
    own.to = own.flying ? 0 : state.on ? 1 : 0;
    if (!own.flying && Math.abs(own.to - own.from) < 1e-3) own.to = 1 - own.to;
  }
  if (p < own.p) return;
  own.p = p;
  const k = p * p * (3 - 2 * p);
  own.ramp = own.from + (own.to - own.from) * k;
  pose(own, own.t);
}

export const controls = [
  {
    id: 'hold-ramp',
    part: 'hold-ramp-lever',
    kind: 'lever',
    label: 'Cargo ramp lever: lower or raise the ramp',
    tip: (own) => (own?.flying ? 'Cargo ramp: locked shut off the berth' : (own?.to ?? 0) > 0.5 ? 'Cargo ramp lever: raise the ramp' : 'Cargo ramp lever: lower the ramp'),
    seconds: 4,
    move: pull,
  },
];

// Every frame: off the berth the ramp is shut; the lamps blink while it moves.
export function idle(t, own, drive = {}) {
  if (!own?.turn) return;
  own.t = t;
  own.flying = (drive.phase ?? 'docked') !== 'docked';
  if (own.flying) {
    own.ramp = 0;
    own.to = 0;
  }
  pose(own, t);
}

export function cockpit() {
  return {};
}
