// The flight deck: up the stair through the hatch, the raised cabin in the nose under its blister of
// glass, as a tactical transport's flight deck is fitted (refs/anvil/board.md, frames 24 and 31 to
// 38). Two deep bucket seats side by side with grey cushions, the pilot's to port (the owner's) and
// the co-pilot's to starboard, each with a stick rising between the knees, a pair of pedals in the
// well under the panel and a thrust lever at the left hand: the pilot's on the side console, the
// co-pilot's on the pedestal. The main panel under its flat black glare shield: two square displays
// before each pilot, the centre display that lists the sessions, the beam camera's screen and three
// round standby gauges; the strips of knobs and radio windows along the glare shield and the
// autopilot's box in its middle; two keypads on the pedestal's sloping face under the centre display,
// and on its top the home key, the ramp switch under its striped guard and the gear handle, each with
// a label of its own. The overhead panel on the roof between the seats, the side consoles outboard,
// breakers either side of the hatch, a REMOVE BEFORE FLIGHT streamer on the window frame by the
// pilot's left hand. Round it all the glazing: the room's panes laid on the hull's own (kit.js
// glazing), each in a bolted frame, the windscreen's centre post with the standby compass on it, the
// lining of the nose between the panes, and the chin panes past the pedals.
//
// Its areas and doorways are plan.js's AREAS.deck and DOORWAYS.deck. Everything is in the room's
// coordinates (plan.js): the bay's floor at y = 0, the flight deck's at UP, the nose toward +z, port
// toward +x. The many small parts are heaped by material and joined zone by zone (anvil.js); what is
// drawn on canvases shares one sheet, so the whole deck draws in a few dozen calls.
import { THREE, basic, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, COPILOT, LAYOUT, UP, DECK, BULKHEAD, GLAZING, INSET, paneCorners, toRoom, onFacet, sectionAt, corners, halfAt } from './plan.js';
import { bin, quad, block, cube, rod, pipe, mesh, hitBox, glazing, fill, gate, plate, hazardEdge, surfaces, painted, sessionList, sessionKey, blink, unit, hash, COLOURS, LAMPS, FACE, MONO } from './kit.js';

export const AREAS = PLAN_AREAS.deck;
export const DOORWAYS = PLAN_DOORWAYS.deck;

const PI = Math.PI;
const TAU = PI * 2;
const L = LAYOUT;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => {
  const q = clamp(k);
  return q * q * (3 - 2 * q);
};

///////////////
// Vectors and frames
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mid = (a, b) => mul(add(a, b), 0.5);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A frame laid on a surface: its origin, `r` to the right and `u` up as the viewer sees it, `n`
// out toward the viewer; at(a, b, c) is the point a along r, b along u and c out.
function frameOf(o, right, up) {
  const r = unit(right);
  const u = unit(up);
  const n = cross(r, u);
  return { o, r, u, n, at: (a, b, c = 0) => [0, 1, 2].map((k) => o[k] + a * r[k] + b * u[k] + c * n[k]) };
}

// A box in a frame, from u0 to u1, v0 to v1 and d0 to d1.
function slab(into, F, u0, u1, v0, v1, d0, d1) {
  block(into, F.at((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), [F.r, F.u, F.n], [Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, Math.abs(d1 - d0) / 2]);
}

// A flat mesh (a plane facing +z) set on a frame at (u, v, d), facing out of it.
function place(made, F, u, v, d) {
  made.position.set(...F.at(u, v, d));
  made.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.r), new THREE.Vector3(...F.u), new THREE.Vector3(...F.n)));
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? mul(n, -1) : n));
    into.uv.push(p[2], p[1]);
  }
}

// A solid made by sweeping a side profile [[z, y], ...] across from x0 to x1: its faces round the
// profile and its two ends.
function prism(into, profile, x0, x1) {
  const c = profile.reduce(([sz, sy], [z, y]) => [sz + z / profile.length, sy + y / profile.length], [0, 0]);
  profile.forEach(([za, ya], i) => {
    const [zb, yb] = profile[(i + 1) % profile.length];
    let [ny, nz] = [-(zb - za), yb - ya];
    if (ny * ((ya + yb) / 2 - c[1]) + nz * ((za + zb) / 2 - c[0]) < 0) [ny, nz] = [-ny, -nz];
    quad(into, [[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], [0, ny, nz]);
  });
  const faces = THREE.ShapeUtils.triangulateShape(profile.map(([z, y]) => new THREE.Vector2(z, y)), []);
  for (const [x, facing] of [[x0, [-1, 0, 0]], [x1, [1, 0, 0]]]) {
    for (const [i, j, k] of faces) tri(into, [x, profile[i][1], profile[i][0]], [x, profile[j][1], profile[j][0]], [x, profile[k][1], profile[k][0]], facing);
  }
}

// A flat face in the plane z, facing `facing` along z, from an outline [[x, y], ...].
function wall(into, outline, z, facing) {
  const faces = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [i, j, k] of faces) tri(into, [...outline[i], z], [...outline[j], z], [...outline[k], z], [0, 0, facing]);
}

// A bar from a to b: `wide` across, `deep` along `out`, running on `past` beyond each end.
function beam(into, a, b, out, wide, deep, past = 0) {
  const along = unit(sub(b, a));
  const o = unit(sub(out, mul(along, dot(out, along))));
  const across = cross(o, along);
  block(into, mid(a, b), [along, across, o], [Math.hypot(...sub(b, a)) / 2 + past, wide / 2, deep / 2]);
}

///////////////
// The sheet everything drawn on a canvas shares
///////////////

// One canvas for every face drawn on the deck: regions are packed onto it in rows as they are asked
// for, and the faces mapped to them are made into two meshes at the end, `lit` (lit by the deck's
// lamps, its legends glowing a little) and `glow` (a display, lit from within). A face hung on a
// moving part is a mesh of that part.
function sheet(wide = 2048) {
  const regions = [];
  const faces = [];
  let [x, y, row] = [0, 0, 0];
  const S = {
    add(w, h, draw) {
      const [rw, rh] = [Math.ceil(w), Math.ceil(h)];
      if (x + rw > wide) [x, y, row] = [0, y + row + 2, 0];
      const region = { x, y, w: rw, h: rh, draw };
      regions.push(region);
      x += rw + 2;
      row = Math.max(row, rh);
      return region;
    },
    // A region of w by h metres at `ppm` pixels a metre.
    plate: (w, h, ppm, draw) => S.add(w * ppm, h * ppm, draw),
    // A face: its corners lower left, lower right, upper right, upper left as its viewer sees them.
    face(region, points, facing, kind = 'lit', parent = null) {
      faces.push({ region, points, facing, kind, parent });
    },
    // A face in a frame, from u0 to u1 and v0 to v1, `d` out.
    on(F, region, u0, u1, v0, v1, d, kind = 'lit', parent = null) {
      S.face(region, [F.at(u0, v0, d), F.at(u1, v0, d), F.at(u1, v1, d), F.at(u0, v1, d)], F.n, kind, parent);
    },
    finish(zone) {
      const high = 2 ** Math.ceil(Math.log2(Math.max(64, y + row)));
      const texture = canvasTex(wide, high, (pen) => {
        for (const r of regions) {
          pen.save();
          pen.translate(r.x, r.y);
          pen.beginPath();
          pen.rect(0, 0, r.w, r.h);
          pen.clip();
          r.draw(pen, r.w, r.h);
          pen.restore();
        }
      });
      const materials = {
        lit: new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#FFFFFF', emissiveIntensity: 0.32, roughness: 0.72, metalness: 0.15 }),
        glow: new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
      };
      const heaps = new Map();
      for (const f of faces) {
        const { x: rx, y: ry, w, h } = f.region;
        const [u0, u1] = [(rx + 0.5) / wide, (rx + w - 0.5) / wide];
        const [v0, v1] = [1 - (ry + h - 0.5) / high, 1 - (ry + 0.5) / high];
        const parent = f.parent ?? zone;
        if (!heaps.has(parent)) heaps.set(parent, {});
        const kinds = heaps.get(parent);
        kinds[f.kind] ??= bin();
        quad(kinds[f.kind], f.points, f.facing, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
      }
      for (const [parent, kinds] of heaps) for (const [kind, heap] of Object.entries(kinds)) mesh(parent, heap, materials[kind], `anvil-deck-${kind}`);
      return { texture, materials };
    },
  };
  return S;
}

///////////////
// What is drawn on the panels
///////////////

const INK = '#E6E4D8';     // legends
const DIM = '#8E948C';     // small print
const GREEN = '#7CF29A';   // display text
const CYAN = '#86D8EE';
const AMBER = '#FFB547';
const SKY = '#2B6FAD';
const EARTH = '#6E4A2A';
const PLATE = '#2B2F2F';   // COLOURS.panel, as the panels' faces are painted

// Words centred on [x, y] in the largest size up to `size` that keeps them inside `wide`.
function legend(pen, words, x, y, wide, size, colour = INK, align = 'center', family = FACE) {
  pen.font = fitFont(pen, words, wide, Math.max(8, Math.round(size)), family, 700);
  pen.fillStyle = colour;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}

function disc(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

function line(pen, points, colour, width) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

// A panel's face plate: paint, a darker edge, a screw in each corner, wear.
function plateFace(pen, w, h, base = PLATE, seed = 0) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  pen.lineWidth = Math.max(1.5, Math.min(w, h) * 0.012);
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  pen.strokeRect(4, 4, w - 8, h - 8);
  const r = Math.max(1.6, Math.min(w, h) * 0.016);
  for (const [sx, sy] of [[0.03, 0.04], [0.97, 0.04], [0.03, 0.96], [0.97, 0.96]]) {
    disc(pen, w * sx, h * sy, r, '#565B58');
    disc(pen, w * sx, h * sy, r * 0.45, '#1A1C1B');
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(255, 255, 255, 0.035)' : 'rgba(0, 0, 0, 0.12)';
    pen.fillRect(w * hash(seed + i * 1.3), h * hash(seed + i * 2.7 + 5), 2 + w * 0.05 * hash(seed + i * 4.1), 1.2);
  }
}

// A row of small push buttons along a line, each with a tick of a legend.
function buttons(pen, x0, y0, x1, y1, count, size) {
  for (let i = 0; i < count; i += 1) {
    const k = (i + 0.5) / count;
    const [x, y] = [lerp(x0, x1, k), lerp(y0, y1, k)];
    pen.fillStyle = '#343937';
    pen.fillRect(x - size / 2, y - size / 2, size, size);
    pen.fillStyle = 'rgba(230, 228, 216, 0.55)';
    pen.fillRect(x - size * 0.25, y - size * 0.06, size * 0.5, size * 0.12);
  }
}

// A window of green figures: a radio's frequency, an autopilot's setting.
function readout(pen, x, y, w, h, words) {
  pen.fillStyle = '#030805';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  pen.lineWidth = 2;
  pen.strokeRect(x, y, w, h);
  legend(pen, words, x + w / 2, y + h / 2, w * 0.9, h * 0.7, GREEN, 'center', MONO);
}

// What each display shows, drawn in its screen [x, y, w, h].
const PAGES = {
  // The flight display: the horizon, the pitch ladder, the speed and height tapes, the heading.
  flight(pen, x, y, w, h) {
    const [cx, cy] = [x + w / 2, y + h * 0.46];
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(-0.05);
    const sky = pen.createLinearGradient(0, -h, 0, 0);
    sky.addColorStop(0, '#174A7C');
    sky.addColorStop(1, SKY);
    pen.fillStyle = sky;
    pen.fillRect(-w, -h * 1.2, w * 2, h * 1.2);
    pen.fillStyle = EARTH;
    pen.fillRect(-w, 0, w * 2, h * 1.2);
    line(pen, [[-w, 0], [w, 0]], '#FFFFFF', Math.max(1, w * 0.012));
    for (const k of [-2, -1, 1, 2]) {
      const half = w * (k % 2 ? 0.07 : 0.13);
      line(pen, [[-half, -k * h * 0.11], [half, -k * h * 0.11]], '#FFFFFF', Math.max(1, w * 0.008));
    }
    pen.restore();
    line(pen, [[cx - w * 0.22, cy], [cx - w * 0.08, cy], [cx - w * 0.05, cy + h * 0.04]], '#FFD23A', Math.max(1.5, w * 0.018));
    line(pen, [[cx + w * 0.22, cy], [cx + w * 0.08, cy], [cx + w * 0.05, cy + h * 0.04]], '#FFD23A', Math.max(1.5, w * 0.018));
    disc(pen, cx, cy, w * 0.012, '#FFD23A');
    pen.fillStyle = 'rgba(8, 10, 12, 0.78)';
    pen.fillRect(x, y + h * 0.1, w * 0.17, h * 0.68);
    pen.fillRect(x + w * 0.83, y + h * 0.1, w * 0.17, h * 0.68);
    pen.fillRect(x, y + h * 0.84, w, h * 0.16);
    for (let i = -2; i <= 2; i += 1) {
      legend(pen, String(Math.max(0, 20 - i * 10)), x + w * 0.085, y + h * (0.44 + i * 0.12), w * 0.15, h * 0.065, '#FFFFFF', 'center', MONO);
      legend(pen, String(Math.max(0, 40 - i * 100)), x + w * 0.915, y + h * (0.44 + i * 0.12), w * 0.15, h * 0.065, '#FFFFFF', 'center', MONO);
    }
    for (let i = -3; i <= 3; i += 1) line(pen, [[cx + i * w * 0.12, y + h * 0.84], [cx + i * w * 0.12, y + h * 0.88]], '#FFFFFF', 1.5);
    legend(pen, '012', cx, y + h * 0.93, w * 0.2, h * 0.08, GREEN, 'center', MONO);
  },
  // The map: range rings round the ship, the route in green, the waypoints.
  map(pen, x, y, w, h) {
    pen.fillStyle = '#040D08';
    pen.fillRect(x, y, w, h);
    const [cx, cy] = [x + w / 2, y + h * 0.82];
    for (const r of [0.3, 0.6, 0.9]) {
      pen.strokeStyle = 'rgba(124, 242, 154, 0.35)';
      pen.lineWidth = 1;
      pen.beginPath();
      pen.arc(cx, cy, h * r, PI * 1.05, PI * 1.95);
      pen.stroke();
    }
    const route = [[cx, cy], [cx + w * 0.08, cy - h * 0.3], [cx - w * 0.12, cy - h * 0.55], [cx + w * 0.18, cy - h * 0.78]];
    line(pen, route, CYAN, Math.max(1.5, w * 0.012));
    for (const [px, py] of route.slice(1)) {
      line(pen, [[px, py - h * 0.03], [px + w * 0.025, py + h * 0.02], [px - w * 0.025, py + h * 0.02], [px, py - h * 0.03]], GREEN, 1.5);
    }
    line(pen, [[cx, cy - h * 0.05], [cx + w * 0.04, cy + h * 0.04], [cx - w * 0.04, cy + h * 0.04], [cx, cy - h * 0.05]], '#FFFFFF', 2);
    legend(pen, 'HDG 012', x + w * 0.04, y + h * 0.07, w * 0.4, h * 0.07, GREEN, 'left', MONO);
    legend(pen, 'MAP 5', x + w * 0.96, y + h * 0.07, w * 0.3, h * 0.07, GREEN, 'right', MONO);
    legend(pen, 'GS 0', x + w * 0.04, y + h * 0.16, w * 0.3, h * 0.06, CYAN, 'left', MONO);
  },
  // The engines: each pod's tilt on an arc, the fuel in bars.
  engines(pen, x, y, w, h) {
    pen.fillStyle = '#050A08';
    pen.fillRect(x, y, w, h);
    for (const [i, name] of [[0, 'NAC 1'], [1, 'NAC 2']]) {
      const [cx, cy, r] = [x + w * (0.27 + i * 0.46), y + h * 0.32, w * 0.17];
      pen.strokeStyle = 'rgba(230, 228, 216, 0.6)';
      pen.lineWidth = Math.max(1.5, w * 0.012);
      pen.beginPath();
      pen.arc(cx, cy, r, PI * 0.8, PI * 2.2);
      pen.stroke();
      line(pen, [[cx, cy], [cx, cy - r]], GREEN, Math.max(2, w * 0.016));
      legend(pen, name, cx, cy + r * 0.75, w * 0.3, h * 0.06, INK, 'center', MONO);
      legend(pen, '90', cx, cy + r * 0.3, w * 0.2, h * 0.08, GREEN, 'center', MONO);
    }
    [0.72, 0.7, 0.55, 0.9, 0.86].forEach((v, i) => {
      const bx = x + w * (0.12 + i * 0.17);
      pen.strokeStyle = 'rgba(230, 228, 216, 0.5)';
      pen.lineWidth = 1;
      pen.strokeRect(bx, y + h * 0.58, w * 0.08, h * 0.28);
      pen.fillStyle = i === 2 ? AMBER : GREEN;
      pen.fillRect(bx + 1, y + h * (0.86 - 0.28 * v), w * 0.08 - 2, h * 0.28 * v);
    });
    legend(pen, 'FUEL  4820', x + w * 0.5, y + h * 0.93, w * 0.8, h * 0.06, GREEN, 'center', MONO);
  },
  // The ship from above in green line: the body, the beam and its pods, the tail.
  systems(pen, x, y, w, h) {
    pen.fillStyle = '#040D08';
    pen.fillRect(x, y, w, h);
    const [cx, top] = [x + w / 2, y + h * 0.14];
    const s = h * 0.7;
    const at = (px, pz) => [cx + px * s * 0.045, top + (1 - (pz + 12.4) / 20.4) * s];
    const width = Math.max(1.5, w * 0.012);
    line(pen, [at(-1.9, 7.9), at(1.9, 7.9), at(1.9, -8), at(1.0, -12), at(-1.0, -12), at(-1.9, -8), at(-1.9, 7.9)], GREEN, width);
    line(pen, [at(-8, 0.7), at(8, 0.7), at(8, -1.9), at(-8, -1.9), at(-8, 0.7)], GREEN, width);
    for (const side of [-1, 1]) {
      line(pen, [at(side * 7.7, 0.9), at(side * 9.6, 0.9), at(side * 9.6, -3.3), at(side * 7.7, -3.3), at(side * 7.7, 0.9)], CYAN, width);
      line(pen, [at(side * 3, -10.4), at(side * 3, -12.4)], GREEN, width);
    }
    line(pen, [at(-3, -11.2), at(3, -11.2)], GREEN, width);
    legend(pen, 'AV-04', x + w * 0.05, y + h * 0.07, w * 0.4, h * 0.07, GREEN, 'left', MONO);
    legend(pen, 'HYD 3000', x + w * 0.95, y + h * 0.07, w * 0.5, h * 0.06, CYAN, 'right', MONO);
    legend(pen, 'GEAR DN', x + w * 0.95, y + h * 0.93, w * 0.5, h * 0.06, GREEN, 'right', MONO);
  },
};

// A square display in its bezel: buttons down both sides and along the top, the screen, its
// legends under it.
function display(page) {
  return (pen, w, h) => {
    plateFace(pen, w, h, '#1C1F1E', w);
    const [x0, x1, y0, y1] = [w * 0.15, w * 0.85, h * 0.15, h * 0.8];
    buttons(pen, w * 0.075, y0, w * 0.075, y1, 6, w * 0.06);
    buttons(pen, w * 0.925, y0, w * 0.925, y1, 6, w * 0.06);
    buttons(pen, x0, h * 0.075, x1, h * 0.075, 5, w * 0.06);
    pen.fillStyle = '#000000';
    pen.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    pen.save();
    pen.beginPath();
    pen.rect(x0, y0, x1 - x0, y1 - y0);
    pen.clip();
    PAGES[page](pen, x0, y0, x1 - x0, y1 - y0);
    const sheen = pen.createLinearGradient(x0, y0, x1, y1);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = sheen;
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    pen.restore();
    legend(pen, 'C/A', w * 0.27, h * 0.9, w * 0.14, h * 0.05, DIM);
    legend(pen, 'ACK', w * 0.73, h * 0.9, w * 0.14, h * 0.05, DIM);
    legend(pen, 'BRT', w * 0.075, h * 0.9, w * 0.1, h * 0.035, DIM);
    legend(pen, 'CON', w * 0.925, h * 0.9, w * 0.1, h * 0.035, DIM);
  };
}

// A round standby gauge: its bezel, a black face, ticks, its word and the needle; or the attitude
// ball.
function gauge(kind) {
  return (pen, w, h) => {
    pen.fillStyle = PLATE;
    pen.fillRect(0, 0, w, h);
    const [cx, cy, r] = [w / 2, h / 2, w * 0.46];
    disc(pen, cx, cy, r, '#3A3E3C');
    disc(pen, cx, cy, r * 0.88, '#070808');
    if (kind === 'attitude') {
      pen.save();
      pen.beginPath();
      pen.arc(cx, cy, r * 0.86, 0, TAU);
      pen.clip();
      pen.fillStyle = SKY;
      pen.fillRect(0, 0, w, cy + r * 0.05);
      pen.fillStyle = EARTH;
      pen.fillRect(0, cy + r * 0.05, w, h);
      line(pen, [[0, cy + r * 0.05], [w, cy + r * 0.05]], '#FFFFFF', Math.max(1, w * 0.02));
      pen.restore();
      line(pen, [[cx - r * 0.5, cy], [cx - r * 0.15, cy]], AMBER, Math.max(2, w * 0.035));
      line(pen, [[cx + r * 0.15, cy], [cx + r * 0.5, cy]], AMBER, Math.max(2, w * 0.035));
      disc(pen, cx, cy, w * 0.025, AMBER);
      return;
    }
    for (let i = 0; i < 20; i += 1) {
      const a = PI * 0.75 + (i / 20) * PI * 1.5;
      const long = i % 5 === 0;
      line(pen, [[cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84], [cx + Math.cos(a) * r * (long ? 0.66 : 0.74), cy + Math.sin(a) * r * (long ? 0.66 : 0.74)]], INK, Math.max(1, w * (long ? 0.025 : 0.012)));
    }
    legend(pen, kind === 'speed' ? 'KNOTS' : 'ALT', cx, cy + r * 0.38, r * 0.9, r * 0.2, INK);
    const a = kind === 'speed' ? PI * 0.8 : PI * 1.9;
    line(pen, [[cx, cy], [cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7]], '#FFFFFF', Math.max(1.5, w * 0.03));
    disc(pen, cx, cy, w * 0.04, '#2A2C2B');
  };
}

// A keypad: rows of wide function keys over a block of letter and figure keys, each with its legend.
const KEYS = ['COMM', 'NAV', 'IFF', 'WPT', 'TIMER', 'MARK', 'EMER', 'DEL', 'CLR', 'ENTER'];
function keypad(pen, w, h) {
  plateFace(pen, w, h, '#1E2120', w * 3);
  const cols = 5;
  const kw = (w * 0.88) / cols;
  for (let i = 0; i < KEYS.length; i += 1) {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    const [x, y] = [w * 0.06 + c * kw, h * 0.05 + r * h * 0.09];
    pen.fillStyle = '#2E3230';
    pen.fillRect(x + 1, y + 1, kw - 3, h * 0.075);
    legend(pen, KEYS[i], x + kw / 2, y + h * 0.04, kw * 0.85, h * 0.04, INK);
  }
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const rows = 8;
  const kh = (h * 0.7) / rows;
  for (let i = 0; i < Math.min(glyphs.length, rows * cols); i += 1) {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    const [x, y] = [w * 0.06 + c * kw, h * 0.26 + r * kh];
    pen.fillStyle = '#262A28';
    pen.fillRect(x + 2, y + 1, kw - 5, kh - 3);
    legend(pen, glyphs[i], x + kw / 2, y + kh / 2, kw * 0.6, kh * 0.55, INK, 'center', MONO);
  }
}

///////////////
// Measurements
///////////////

// The main panel's face: from its foot up, leaning back as it rises to the glare shield; `u` runs to
// the pilot's right (toward -x), `v` up the face, `d` out toward the seats.
const LEAN = 0.16;
const P = frameOf([0, L.panel.bottom, L.panel.z[0] + 0.04], [-1, 0, 0], [0, 1, LEAN]);
const TOP = (L.panel.top - L.panel.bottom) / P.u[1];  // v of the panel's top edge

// Everything on the panel's face, [u0, u1] by [v0, v1] in metres: two displays before each pilot,
// the centre display over the pedestal, the beam camera's screen, three standby gauges. Each has a
// space of its own, inside the face and under the glare shield's lip.
export const PANEL = {
  half: L.panel.half,
  top: TOP,
  lip: 0.735,
  items: [
    { id: 'display-pilot-outer', page: 'flight', u: [-0.795, -0.565], v: [0.42, 0.69] },
    { id: 'display-pilot-inner', page: 'map', u: [-0.545, -0.315], v: [0.42, 0.69] },
    { id: 'display-copilot-inner', page: 'engines', u: [0.315, 0.545], v: [0.42, 0.69] },
    { id: 'display-copilot-outer', page: 'systems', u: [0.565, 0.795], v: [0.42, 0.69] },
    { id: 'display-centre', u: [-0.26, 0.02], v: [0.49, 0.7] },
    { id: 'camera', u: [0.06, 0.26], v: [0.595, 0.705] },
    { id: 'gauge-attitude', gauge: 'attitude', u: [0.061, 0.129], v: [0.505, 0.573] },
    { id: 'gauge-speed', gauge: 'speed', u: [0.136, 0.204], v: [0.505, 0.573] },
    { id: 'gauge-height', gauge: 'height', u: [0.211, 0.279], v: [0.505, 0.573] },
  ],
};
const ITEM = Object.fromEntries(PANEL.items.map((item) => [item.id, item]));

// The pedestal between the seats: its top runs from `aft` to `front`, rising from `low` to `high`;
// its sloping face climbs from there to the panel at `top`. Things on the top, [x, z] and half sizes,
// each with its label in a space of its own: the home key, the ramp switch under its guard and the
// gear handle on the pilot's side; the co-pilot's thrust lever in its slot on the other, the radio
// head aft of it.
const PED = { half: L.pedestal.half[0], aft: L.pedestal.at[1] - L.pedestal.half[1], front: 5.0, low: 1.68, high: 1.76, top: L.pedestal.top - 0.02 };
const pedY = (z) => lerp(PED.low, PED.high, (z - PED.aft) / (PED.front - PED.aft));
export const PEDESTAL = {
  half: PED.half,
  z: [PED.aft, PED.front],
  items: [
    { id: 'home', at: [0.095, 4.56], half: [0.035, 0.03] },
    { id: 'label-home', words: 'NAV HOME', at: [0.095, 4.505], half: [0.06, 0.016] },
    { id: 'ramp', at: [0.095, 4.72], half: [0.042, 0.05] },
    { id: 'label-ramp', words: 'RAMP', at: [0.095, 4.632], half: [0.05, 0.016] },
    { id: 'gear', at: [0.095, 4.9], half: [0.035, 0.04] },
    { id: 'label-gear', words: 'GEAR', at: [0.095, 4.82], half: [0.05, 0.016] },
    { id: 'thrust', at: [-0.085, 4.72], half: [0.014, 0.14] },
    { id: 'label-thrust', words: 'THRUST', at: [-0.085, 4.54], half: [0.065, 0.016] },
    { id: 'label-max', words: 'MAX', at: [-0.14, 4.84], half: [0.028, 0.013] },
    { id: 'label-idle', words: 'IDLE', at: [-0.14, 4.6], half: [0.028, 0.013] },
    { id: 'radio-head', words: '7700', at: [-0.08, 4.474], half: [0.06, 0.015] },
  ],
};
const PED_AT = Object.fromEntries(PEDESTAL.items.map((item) => [item.id, item]));

// The glare shield's top, a frame running forward from its lip at the pilots' side to the panel's
// top edge: `u` to the pilot's right, `v` forward, `d` up.
const HOOD_DEEP = 0.17;
const HOOD_FRONT = P.at(0, PANEL.lip + 0.025, HOOD_DEEP);
const HOOD_BACK = P.at(0, TOP + 0.04, 0);
const HOOD = frameOf(HOOD_FRONT, [-1, 0, 0], sub(HOOD_BACK, HOOD_FRONT));
const HOOD_LONG = Math.hypot(...sub(HOOD_BACK, HOOD_FRONT));

// Along the glare shield, each pilot's strip: a radio's window, the master caution lamp, two knobs
// and two buttons, at u (outward from the middle) in metres; the autopilot's box between them.
const STRIP = [
  { kind: 'window', u: [0.62, 0.8] },
  { kind: 'caution', u: [0.49, 0.58] },
  { kind: 'knob', u: 0.44 },
  { kind: 'knob', u: 0.36 },
  { kind: 'button', u: 0.31 },
  { kind: 'button', u: 0.27 },
];
const AUTO = { half: 0.22, high: 0.055, knobs: [-0.16, -0.08, 0, 0.08, 0.16], words: ['CRS', 'HDG', 'SPEED', 'ALT', 'HVR ALT'], set: ['179', '012', '050', '0040', '50'] };

// The side consoles outboard of the seats, port and starboard: across from `inner` to `outer`, from
// `aft` to `fore`, their tops rising from `low` to `high`. The pilot's thrust lever stands in its
// slot on the port one.
const CONSOLE = { inner: 1.02, outer: 1.42, aft: 3.95, fore: 5.05, low: 1.72, high: 1.8 };
const conY = (z) => lerp(CONSOLE.low, CONSOLE.high, (z - CONSOLE.aft) / (CONSOLE.fore - CONSOLE.aft));
const THRUST = { x: 1.1, z: 4.7, slot: [4.52, 4.88] };

// The overhead panel: a box hung from the roof between the seats; its face under it from `faceAft`
// to `faceFore`, a lamp bay aft of that with the dome lamp's lens; its switches in rows; the row of
// lighting switches the overhead control throws; the fire handles at its fore end.
const OH = { half: L.overhead.x[1], low: L.overhead.low, aft: L.overhead.z[0], fore: L.overhead.z[1] - 0.05, faceAft: 4.13, faceFore: 4.86, roof: 3.52 };
const OH_ROWS = [4.36, 4.5, 4.64];
const OH_COLS = [-0.21, -0.14, -0.07, 0.07, 0.14, 0.21];
const OH_THROW = { z: 4.2, xs: [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2] };
const OH_FIRE = [4.73, 4.84];

// The seats, by the seated eye's [x, z]; the seat's base is under it, its back behind.
const SEATS = [
  { at: L.pilot, part: 'anvil-pilot-seat' },
  { at: L.copilot, part: 'anvil-copilot-seat' },
];
const BACK_TILT = 0.21;

// The hatch in the bulkhead, from DOORWAYS: its half width and the height of its head.
const HATCH = { half: DOORWAYS[0].span[0] / 2, top: DOORWAYS[0].at[1] + DOORWAYS[0].span[1] };

// How far the floor runs into the nose, past the pedals, before the chin panes.
const FLOOR_FORE = 6.4;

///////////////
// The shell: lining, floor, bulkhead, coaming
///////////////

// The glazing's panes on one facet of the nose.
const panesOn = (facet, side) => GLAZING.filter((pane) => pane.facet === facet && (facet === 'roof' || pane.side === side));

// A corner of the lining on a facet at z and t (across the facet), INSET inside the skin. A corner on
// a pane's long edge lies on that edge's straight line, so the lining meets the flat pane with no gap.
function liningAt(facet, side, z, t) {
  for (const pane of panesOn(facet, side)) {
    for (const edge of pane.t) {
      if (Math.abs(t - edge) < 1e-9 && z >= pane.z[0] - 1e-9 && z <= pane.z[1] + 1e-9) {
        const [a, b] = [onFacet(pane.z[0], facet, side, edge, INSET), onFacet(pane.z[1], facet, side, edge, INSET)];
        const k = (z - pane.z[0]) / (pane.z[1] - pane.z[0]);
        return toRoom([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]);
      }
    }
  }
  return toRoom(onFacet(z, facet, side, t, INSET));
}

// Breakpoints from a to b: the given ones between them, and more so no step is longer than `most`.
function steps(a, b, given, most) {
  const marks = [...new Set([a, b, ...given.filter((v) => v > a && v < b)].map((v) => Math.round(v * 1e4) / 1e4))].sort((p, q) => p - q);
  const out = [marks[0]];
  for (let i = 1; i < marks.length; i += 1) {
    const n = Math.ceil((marks[i] - marks[i - 1]) / most - 1e-9);
    for (let k = 1; k <= n; k += 1) out.push(lerp(marks[i - 1], marks[i], k / n));
  }
  return out;
}

// The lining of the flight deck and the nose from inside, from the bulkhead to the nose's last
// station: every facet in cells between the panes' edges, the panes left open; under the floor only
// where the nose runs on past it.
function lining(into) {
  const facets = [['roof', 1], ['belly', 1], ...[1, -1].flatMap((side) => [['upper', side], ['side', side], ['lower', side]])];
  const zs = steps(BULKHEAD, 7.85, [...GLAZING.flatMap((pane) => pane.z), 4.9, 5.5, 6.45, 7.05, 7.55, FLOOR_FORE], 0.32);
  for (const [facet, side] of facets) {
    const panes = panesOn(facet, side);
    const ts = steps(0, 1, panes.flatMap((pane) => pane.t), 0.26);
    for (let i = 0; i < zs.length - 1; i += 1) {
      const [z0, z1] = [zs[i], zs[i + 1]];
      for (let j = 0; j < ts.length - 1; j += 1) {
        const [t0, t1] = [ts[j], ts[j + 1]];
        const [zc, tc] = [(z0 + z1) / 2, (t0 + t1) / 2];
        if (panes.some((pane) => zc > pane.z[0] && zc < pane.z[1] && tc > pane.t[0] && tc < pane.t[1])) continue;
        const points = [liningAt(facet, side, z0, t0), liningAt(facet, side, z1, t0), liningAt(facet, side, z1, t1), liningAt(facet, side, z0, t1)];
        if (z1 <= FLOOR_FORE + 1e-6 && points.every(([, y]) => y < UP - 0.04)) continue;
        const s = sectionAt(zc);
        const middle = (s.keel[0] + s.roof[0]) / 2 - DECK;
        const c = points.reduce((sum, p) => add(sum, mul(p, 0.25)), [0, 0, 0]);
        quad(into, points, unit([-c[0], middle - c[1], 0.2]));
      }
    }
  }
  // The nose closed at its last station.
  wall(into, corners(sectionAt(7.85), INSET).map(([x, y]) => [x, y - DECK]), 7.85, -1);
}

// The floor, from the bulkhead into the nose as far as the pedals' well, out to the lining.
function floor(into) {
  const zs = [BULKHEAD, 4.3, 4.9, 5.3, 5.62, 6.0, FLOOR_FORE];
  const reach = (z) => halfAt(z, DECK + UP, INSET) + 0.01;
  plate(into, [...zs.map((z) => [reach(z), z]), ...zs.slice().reverse().map((z) => [-reach(z), z])], UP);
}

// The bulkhead's face toward the flight deck, from the floor to the roof, the hatch cut from it.
function bulkhead(into) {
  const z = BULKHEAD + 0.02;
  const ring = corners(sectionAt(z), INSET).map(([x, y]) => [x, y - DECK]);
  const [chine, shoulder, roof] = [ring[1], ring[2], ring[3]];
  const xr = lerp(chine[0], shoulder[0], (UP - chine[1]) / (shoulder[1] - chine[1]));
  const outline = [[xr, UP], shoulder, roof, [-roof[0], roof[1]], [-shoulder[0], shoulder[1]], [-xr, UP], [-HATCH.half, UP], [-HATCH.half, HATCH.top], [HATCH.half, HATCH.top], [HATCH.half, UP]];
  wall(into, outline, z, 1);
}

// The anti-glare deck from the glare shield's back edge forward to the windscreen's foot, flat
// black, as wide as the glare shield; past its ends the nose is open down to the chin panes.
function coaming(into) {
  const foot = [0, 2.125, 6.4];
  const cuts = 4;
  const row = (k) => {
    const [y, z] = [lerp(HOOD_BACK[1], foot[1], k), lerp(HOOD_BACK[2], foot[2], k)];
    const x = Math.min(halfAt(z, y + DECK, INSET + 0.02), PANEL.half + 0.06);
    return [[x, y, z], [-x, y, z]];
  };
  for (let i = 0; i < cuts; i += 1) {
    const [a, b] = [row(i / cuts), row((i + 1) / cuts)];
    quad(into, [a[0], b[0], b[1], a[1]], [0, 1, -0.1]);
  }
}

///////////////
// The glazing's frames
///////////////

// A pane's corners in the room, its middle, and the way into the room from it.
function paneOf(id) {
  const pane = GLAZING.find((entry) => entry.id === id);
  const points = paneCorners(pane, INSET).map((p) => toRoom(p));
  const c = points.reduce((sum, p) => add(sum, mul(p, 0.25)), [0, 0, 0]);
  let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  if (dot(n, sub([0, 2.4, 4.6], c)) < 0) n = mul(n, -1);
  return { points, c, n };
}

// A frame round every pane, standing in from the glass and bolted along its length; the
// windscreen's centre post with the standby compass on its head; the strip down the roof between the
// eyebrow panes.
function frames(bins, S) {
  const WIDE = 0.07;
  const DEEP = 0.05;
  for (const pane of GLAZING) {
    const { points, n } = paneOf(pane.id);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [points[i], points[(i + 1) % 4]];
      beam(bins.frame, add(a, mul(n, DEEP / 2)), add(b, mul(n, DEEP / 2)), n, WIDE, DEEP, WIDE / 2);
      const count = Math.max(2, Math.floor(Math.hypot(...sub(b, a)) / 0.13));
      for (let k = 1; k < count; k += 1) cube(bins.bolt, 0.014, 0.014, 0.014, ...add(add(a, mul(sub(b, a), k / count)), mul(n, DEEP + 0.004)));
    }
  }
  const port = paneOf('screen-port');
  const mirror = (p) => mid(p, [-p[0], p[1], p[2]]);
  const top = mirror(port.points[0]);
  const foot = mirror(port.points[1]);
  beam(bins.frame, add(top, mul(port.n, 0.05)), add(foot, mul(port.n, 0.05)), port.n, 0.12, 0.1, 0.04);
  // The standby compass on the post's head, its card toward the seats.
  const compass = add(add(top, mul(port.n, 0.13)), [0, -0.07, 0.02]);
  cube(bins.shield, 0.09, 0.075, 0.07, ...compass);
  const card = S.plate(0.07, 0.05, 900, (pen, w, h) => {
    pen.fillStyle = '#0A0B0A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#E8E2C8';
    pen.fillRect(w * 0.08, h * 0.2, w * 0.84, h * 0.6);
    for (let i = 0; i < 9; i += 1) line(pen, [[w * (0.12 + i * 0.095), h * 0.2], [w * (0.12 + i * 0.095), h * (i % 2 ? 0.34 : 0.42)]], '#141414', 1.5);
    legend(pen, 'N   3   6', w / 2, h * 0.62, w * 0.76, h * 0.26, '#141414', 'center', MONO);
    line(pen, [[w / 2, h * 0.12], [w / 2, h * 0.88]], '#D83020', 2);
  });
  S.face(card, [add(compass, [0.035, -0.025, -0.036]), add(compass, [-0.035, -0.025, -0.036]), add(compass, [-0.035, 0.025, -0.036]), add(compass, [0.035, 0.025, -0.036])], [0, 0, -1]);
  const brow = paneOf('eyebrow-port');
  beam(bins.frame, add(mirror(brow.points[0]), mul(brow.n, 0.04)), add(top, mul(brow.n, 0.04)), brow.n, 0.14, 0.08, 0.03);
}

///////////////
// The main panel and the glare shield
///////////////

function panel(bins, S, own, zone) {
  const half = L.panel.half;
  // The body: the upper panel across the cabin, the centre column down to the floor, and recessed
  // knee panels either side of it over the pedals' well.
  slab(bins.panel, P, -half, half, 0.4, TOP, -0.16, 0);
  slab(bins.panel, P, -0.3, 0.3, 0, 0.4, -0.16, 0);
  S.on(P, S.plate(half * 2, TOP - 0.4, 300, panelFace), -half, half, 0.4, TOP, 0.001);
  for (const s of [-1, 1]) {
    slab(bins.panel, P, s * 0.3, s * half, 0.04, 0.4, -0.22, -0.06);
    const [u0, u1] = s < 0 ? [-0.8, -0.34] : [0.34, 0.8];
    S.on(P, S.plate(0.46, 0.3, 500, (pen, w, h) => kneePanel(pen, w, h, s)), u0, u1, 0.06, 0.36, -0.058);
    // Cable runs from under the panel down into the well, as the frames show them.
    for (const k of [0, 1]) {
      const u = s * (0.42 + k * 0.2);
      pipe(bins.shield, [P.at(u, 0.05, -0.1), P.at(u + s * 0.04, -0.06, -0.06), [-u - s * 0.05, UP + 0.08, 5.55 + 0.08 * k]], 0.012, 6);
    }
  }
  // Each display and the beam camera's screen in its raised bezel; the gauges in round ones.
  for (const item of PANEL.items) {
    const [u0, u1] = item.u;
    const [v0, v1] = item.v;
    if (item.gauge) {
      const [u, v, r] = [(u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2];
      rod(bins.frame, P.at(u, v, 0), P.at(u, v, 0.016), r * 0.98, 12);
      S.on(P, S.plate(u1 - u0, v1 - v0, 1600, gauge(item.gauge)), u0, u1, v0, v1, 0.0165);
      continue;
    }
    slab(bins.panel, P, u0, u1, v0, v1, 0, 0.022);
    if (item.page) S.on(P, S.plate(u1 - u0, v1 - v0, 950, display(item.page)), u0, u1, v0, v1, 0.0225, 'glow');
  }
  // The centre display, where the sessions are listed, in its bezel; redrawn by idle.
  const centre = ITEM['display-centre'];
  S.on(P, S.plate(centre.u[1] - centre.u[0], centre.v[1] - centre.v[0], 600, (pen, w, h) => {
    plateFace(pen, w, h, '#1C1F1E', 7);
    buttons(pen, w * 0.035, h * 0.15, w * 0.035, h * 0.85, 5, w * 0.035);
    buttons(pen, w * 0.965, h * 0.15, w * 0.965, h * 0.85, 5, w * 0.035);
  }), centre.u[0], centre.u[1], centre.v[0], centre.v[1], 0.0225);
  const texture = canvasTex(384, 288, (pen, w, h) => sessionList(pen, w, h));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.name = 'anvil-centre-display';
  place(screen, P, (centre.u[0] + centre.u[1]) / 2, (centre.v[0] + centre.v[1]) / 2, 0.024);
  zone.add(screen);
  own.screen = screen;
  own.texture = texture;
  // The beam camera's screen: the port pod and its plume (interior.flight.screen).
  const cam = ITEM.camera;
  S.on(P, S.plate(cam.u[1] - cam.u[0], cam.v[1] - cam.v[0], 600, (pen, w, h) => {
    plateFace(pen, w, h, '#1C1F1E', 11);
    legend(pen, 'BEAM CAM  PORT', w / 2, h * 0.93, w * 0.6, h * 0.08, DIM);
  }), cam.u[0], cam.u[1], cam.v[0], cam.v[1], 0.0225);
  const camera = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), basic('#0A1014'));
  camera.name = 'anvil-beam-camera';
  camera.userData.outside = 'screen';
  place(camera, P, (cam.u[0] + cam.u[1]) / 2, (cam.v[0] + cam.v[1]) / 2 + 0.004, 0.024);
  zone.add(camera);
  own.camera = camera;
  // The glare shield: its top running back to the panel, the lip at its front edge, the cheeks
  // wrapping down at its ends.
  slab(bins.shield, HOOD, -half - 0.04, half + 0.04, 0, HOOD_LONG + 0.02, -0.025, 0);
  slab(bins.shield, P, -half - 0.04, half + 0.04, PANEL.lip, PANEL.lip + 0.035, HOOD_DEEP - 0.02, HOOD_DEEP + 0.005);
  for (const s of [-1, 1]) slab(bins.shield, P, s * (half + 0.005), s * (half + 0.045), 0.38, TOP + 0.03, 0, HOOD_DEEP);
  // The strips along its top before each pilot, their knobs and buttons; the master caution lamps.
  const caution = cautionLamp();
  for (const s of [-1, 1]) {
    const [u0, u1] = s < 0 ? [-0.84, -0.25] : [0.25, 0.84];
    S.on(HOOD, S.plate(0.59, 0.15, 700, (pen, w, h) => strip(pen, w, h, s)), u0, u1, 0.01, 0.16, 0.001);
    for (const item of STRIP) {
      if (item.kind === 'knob') {
        rod(bins.shield, HOOD.at(s * item.u, 0.075, 0), HOOD.at(s * item.u, 0.075, 0.02), 0.014, 8);
        rod(bins.frame, HOOD.at(s * item.u, 0.075, 0.02), HOOD.at(s * item.u, 0.075, 0.026), 0.008, 6);
      } else if (item.kind === 'button') {
        slab(bins.shield, HOOD, s * item.u - 0.012, s * item.u + 0.012, 0.05, 0.08, 0, 0.012);
      } else if (item.kind === 'caution') {
        const [a, b] = s < 0 ? [-item.u[1], -item.u[0]] : item.u;
        slab(bins.frame, HOOD, a, b, 0.045, 0.105, 0, 0.012);
        quad(caution.heap, [HOOD.at(a + 0.005, 0.05, 0.0125), HOOD.at(b - 0.005, 0.05, 0.0125), HOOD.at(b - 0.005, 0.1, 0.0125), HOOD.at(a + 0.005, 0.1, 0.0125)], HOOD.n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }
  mesh(zone, caution.heap, caution.material, 'anvil-master-caution');
  own.caution = caution.material;
  // The autopilot's box in the middle: its face of windows, knobs and hold buttons.
  slab(bins.panel, HOOD, -AUTO.half, AUTO.half, 0.005, HOOD_LONG - 0.005, 0, AUTO.high);
  S.on(HOOD, S.plate(AUTO.half * 2, HOOD_LONG - 0.01, 900, autopilot), -AUTO.half, AUTO.half, 0.005, HOOD_LONG - 0.005, AUTO.high + 0.001, 'glow');
  for (const u of AUTO.knobs) rod(bins.shield, HOOD.at(u, 0.075, AUTO.high), HOOD.at(u, 0.075, AUTO.high + 0.018), 0.011, 8);
}

// The upper panel's face round its displays: seams between the modules, screws, small placards.
function panelFace(pen, w, h) {
  plateFace(pen, w, h, PLATE, 600);
  const half = L.panel.half;
  const x = (u) => ((u + half) / (half * 2)) * w;
  for (const u of [-0.555, -0.3, 0.3, 0.555]) line(pen, [[x(u), 0], [x(u), h]], 'rgba(0, 0, 0, 0.55)', 2);
  for (const u of [-0.68, -0.43, 0.43, 0.68]) {
    legend(pen, 'DIM', x(u) - w * 0.03, h * 0.93, w * 0.03, h * 0.06, DIM);
    disc(pen, x(u) + w * 0.01, h * 0.93, h * 0.025, '#151716');
  }
}

// The master caution lamps' face: one material for both, tinted dark until a session waits on the
// owner (idle).
function cautionLamp() {
  const texture = canvasTex(128, 80, (pen, w, h) => {
    pen.fillStyle = '#FF9A2A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
    pen.fillRect(0, h * 0.48, w, 3);
    legend(pen, 'MASTER', w / 2, h * 0.27, w * 0.86, h * 0.34, '#2A0C00');
    legend(pen, 'CAUTION', w / 2, h * 0.72, w * 0.86, h * 0.34, '#2A0C00');
  });
  return { heap: bin(), material: new THREE.MeshBasicMaterial({ map: texture, color: '#4A3626', toneMapped: false }) };
}

// A pilot's strip along the glare shield: the radio's window, the knobs' and buttons' legends.
// `s` is -1 for the pilot's (to the left), 1 for the co-pilot's.
function strip(pen, w, h, s) {
  plateFace(pen, w, h, '#202423', 40 + s);
  const x = (u) => (s < 0 ? (0.84 - u) / 0.59 : (u - 0.25) / 0.59) * w;
  for (const item of STRIP) {
    if (item.kind === 'window') {
      const [a, b] = [x(item.u[0]), x(item.u[1])].sort((p, q) => p - q);
      readout(pen, a, h * 0.3, b - a, h * 0.36, s < 0 ? '121.50  243.00' : '251.30  118.10');
      legend(pen, 'ACTIVE      STBY', (a + b) / 2, h * 0.16, b - a, h * 0.12, DIM);
    } else if (item.kind === 'knob') {
      disc(pen, x(item.u), h * 0.5, h * 0.16, '#151716');
      legend(pen, item.u > 0.4 ? 'VOL' : 'BRT', x(item.u), h * 0.86, w * 0.08, h * 0.13, INK);
    } else if (item.kind === 'button') {
      legend(pen, item.u > 0.3 ? 'XFR' : 'TST', x(item.u), h * 0.86, w * 0.06, h * 0.12, INK);
    }
  }
}

// The autopilot's face: what each knob sets in its window over it, the knob, and HOLD under it.
function autopilot(pen, w, h) {
  plateFace(pen, w, h, '#1E2221', 77);
  const x = (u) => ((u + AUTO.half) / (AUTO.half * 2)) * w;
  AUTO.knobs.forEach((u, i) => {
    const cx = x(u);
    legend(pen, AUTO.words[i], cx, h * 0.9, w * 0.15, h * 0.11, INK);
    readout(pen, cx - w * 0.07, h * 0.62, w * 0.14, h * 0.2, AUTO.set[i]);
    disc(pen, cx, h * 0.44, h * 0.13, '#121413');
    pen.fillStyle = '#3A3F3C';
    pen.fillRect(cx - w * 0.04, h * 0.12, w * 0.08, h * 0.1);
    legend(pen, 'HOLD', cx, h * 0.05, w * 0.12, h * 0.07, DIM);
  });
  for (const cx of [w * 0.015, w * 0.985]) legend(pen, 'CPLD', cx, h * 0.5, w * 0.05, h * 0.09, AMBER);
}

// A knee panel under the displays: a clock, the brake, pedal and wiper switches. `s` -1 for the
// pilot's.
function kneePanel(pen, w, h, s) {
  plateFace(pen, w, h, '#252928', 90 + s);
  const cx = s < 0 ? w * 0.8 : w * 0.2;
  disc(pen, cx, h * 0.42, h * 0.2, '#3A3E3C');
  disc(pen, cx, h * 0.42, h * 0.17, '#070808');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    line(pen, [[cx + Math.cos(a) * h * 0.13, h * 0.42 + Math.sin(a) * h * 0.13], [cx + Math.cos(a) * h * 0.16, h * 0.42 + Math.sin(a) * h * 0.16]], INK, 2);
  }
  line(pen, [[cx, h * 0.42], [cx + h * 0.08, h * 0.34]], '#FFFFFF', 2.5);
  const x0 = s < 0 ? w * 0.06 : w * 0.42;
  ['PARK BRAKE', 'PEDAL ADJ', 'WIPER'].forEach((words, i) => {
    const y = h * (0.2 + i * 0.27);
    pen.fillStyle = '#1A1D1C';
    pen.fillRect(x0, y - h * 0.09, w * 0.5, h * 0.18);
    disc(pen, x0 + w * 0.06, y, h * 0.045, '#C9CCC4');
    legend(pen, words, x0 + w * 0.3, y, w * 0.36, h * 0.1, INK);
  });
}

///////////////
// The pedestal
///////////////

// The pedestal's slope from its top up to the panel: `u` to the pilot's right, `v` up the slope.
const JOINT = P.at(0, (PED.top - L.panel.bottom) / P.u[1], 0)[2];
const SLOPE = frameOf([0, PED.high, PED.front], [-1, 0, 0], [0, PED.top - PED.high, JOINT - PED.front]);
const SLOPE_LONG = Math.hypot(PED.top - PED.high, JOINT - PED.front);

// A point on the pedestal's top.
const pedTop = (x, z) => [x, pedY(z) + 0.001, z];

function pedestal(bins, S, own, zone) {
  const shared = surfaces();
  const [h, aft, front] = [PED.half, PED.aft, PED.front];
  prism(bins.panel, [[aft, UP], [JOINT + 0.02, UP], [JOINT + 0.02, PED.top], [front, PED.high], [aft, PED.low]], -h, h);
  // Its top as the pilot sees it looking down, forward up the picture: every label in its own
  // space, the slot of the co-pilot's thrust lever and its marks, the radio head.
  const top = S.plate(h * 2, front - aft, 600, (pen, w, hh) => {
    plateFace(pen, w, hh, PLATE, 120);
    const px = (x) => ((h - x) / (h * 2)) * w;
    const py = (z) => ((front - z) / (front - aft)) * hh;
    const box = (item) => [px(item.at[0] + item.half[0]), py(item.at[1] + item.half[1]), (item.half[0] * 2 * w) / (h * 2), (item.half[1] * 2 * hh) / (front - aft)];
    for (const item of PEDESTAL.items) {
      const [bx, by, bw, bh] = box(item);
      if (item.id === 'radio-head') readout(pen, bx, by, bw, bh, item.words);
      else if (item.words) legend(pen, item.words, bx + bw / 2, by + bh / 2, bw, bh * 1.1, item.id === 'label-ramp' ? AMBER : INK);
      else if (item.id === 'thrust') {
        pen.fillStyle = '#050606';
        pen.fillRect(bx, by, bw, bh);
        for (let k = 0; k <= 4; k += 1) line(pen, [[bx + bw + 2, by + (k * bh) / 4], [bx + bw + 8, by + (k * bh) / 4]], INK, 1.5);
      } else {
        pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
        pen.fillRect(bx, by, bw, bh);
      }
    }
  });
  S.face(top, [pedTop(h, aft), pedTop(-h, aft), pedTop(-h, front), pedTop(h, front)], [0, 1, 0]);
  // The slope: the radio's display, the two keypads, the radio call plate.
  const pad = S.plate(0.15, 0.2, 1100, keypad);
  for (const [u0, u1] of [[-0.165, -0.012], [0.012, 0.165]]) {
    slab(bins.frame, SLOPE, u0, u1, 0.085, 0.29, 0, 0.012);
    S.on(SLOPE, pad, u0, u1, 0.085, 0.29, 0.0125);
  }
  S.on(SLOPE, S.plate(0.34, 0.05, 700, (pen, w, hh) => {
    plateFace(pen, w, hh, '#1E2120', 130);
    pen.fillStyle = '#D9D4BE';
    pen.fillRect(w * 0.2, hh * 0.18, w * 0.6, hh * 0.64);
    legend(pen, 'RADIO CALL  AV-04', w / 2, hh / 2, w * 0.56, hh * 0.46, '#151515');
  }), -0.17, 0.17, 0.3, Math.min(SLOPE_LONG - 0.005, 0.35), 0.002);
  const radio = canvasTex(256, 40, (pen, w, hh) => radioFace(pen, w, hh, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.047), new THREE.MeshBasicMaterial({ map: radio, toneMapped: false }));
  face.name = 'anvil-radio-readout';
  place(face, SLOPE, 0, 0.045, 0.003);
  zone.add(face);
  own.radio = { texture: radio, shown: 0 };
  const keys = hitBox(zone, 'anvil-pedestal', 0.36, 0.08, 0.3, 0, ...SLOPE.at(0, 0.17, 0.03).slice(1));
  keys.rotation.x = -Math.atan2(SLOPE.u[1], SLOPE.u[2]);
  // The co-pilot's thrust lever in its slot, its grip at the left hand.
  const base = pedTop(PED_AT.thrust.at[0], 4.66);
  cube(bins.frame, 0.022, 0.12, 0.03, base[0], base[1] + 0.06, base[2] + 0.01);
  thrustGrip(bins, add(base, [0, 0.13, 0.03]), -1);
  // The gear handle: its lever and its wheel-shaped knob.
  const gb = pedTop(PED_AT.gear.at[0], PED_AT.gear.at[1] + 0.02);
  cube(bins.frame, 0.06, 0.012, 0.06, gb[0], gb[1] + 0.006, gb[2]);
  cube(bins.frame, 0.014, 0.08, 0.014, gb[0], gb[1] + 0.045, gb[2]);
  rod(bins.bulb, [gb[0] - 0.018, gb[1] + 0.09, gb[2]], [gb[0] + 0.018, gb[1] + 0.09, gb[2]], 0.022, 10);
  // The home key: a lit push button the owner presses to take her home.
  const key = new THREE.Group();
  key.name = 'anvil-home-key';
  key.position.set(...pedTop(...PED_AT.home.at));
  zone.add(key);
  const cap = bin();
  cube(cap, 0.058, 0.022, 0.05, 0, 0.011, 0);
  mesh(key, cap, shared.frame, 'anvil-home-key-cap');
  const lens = S.plate(0.05, 0.042, 1200, (pen, w, hh) => {
    pen.fillStyle = '#0B1F12';
    pen.fillRect(0, 0, w, hh);
    legend(pen, 'HOME', w / 2, hh / 2, w * 0.8, hh * 0.5, GREEN);
  });
  S.face(lens, [[0.025, 0.0225, -0.021], [-0.025, 0.0225, -0.021], [-0.025, 0.0225, 0.021], [0.025, 0.0225, 0.021]], [0, 1, 0], 'glow', key);
  hitBox(key, 'anvil-home-key-reach', 0.1, 0.07, 0.08, 0, 0.03, 0);
  own.key = key;
  // The ramp switch under its striped guard, the guard hinged at its aft edge.
  const sw = new THREE.Group();
  sw.name = 'anvil-ramp-switch';
  sw.position.set(...pedTop(...PED_AT.ramp.at));
  zone.add(sw);
  const parts = { base: bin(), yellow: bin(), red: bin(), flap: bin() };
  cube(parts.base, 0.07, 0.012, 0.09, 0, 0.006, 0);
  for (const x of [-0.033, 0.033]) cube(parts.yellow, 0.006, 0.03, 0.08, x, 0.027, 0);
  mesh(sw, parts.base, shared.shield, 'anvil-ramp-switch-base');
  mesh(sw, parts.yellow, shared.yellow, 'anvil-ramp-switch-cheeks');
  const toggle = new THREE.Group();
  toggle.position.set(0, 0.012, 0);
  sw.add(toggle);
  rod(parts.red, [0, 0, 0], [0, 0.03, 0], 0.005, 6);
  rod(parts.red, [0, 0.03, 0], [0, 0.036, 0], 0.009, 8);
  mesh(toggle, parts.red, shared.red, 'anvil-ramp-switch-toggle');
  const guard = new THREE.Group();
  guard.position.set(0, 0.046, -0.045);
  sw.add(guard);
  cube(parts.flap, 0.074, 0.006, 0.092, 0, 0, 0.046);
  mesh(guard, parts.flap, shared.yellow, 'anvil-ramp-guard');
  const stripes = S.plate(0.074, 0.092, 1000, (pen, w, hh) => {
    pen.fillStyle = COLOURS.yellow;
    pen.fillRect(0, 0, w, hh);
    pen.fillStyle = '#15130F';
    for (let x = -hh; x < w + hh; x += w * 0.5) {
      pen.beginPath();
      pen.moveTo(x, hh);
      pen.lineTo(x + hh, 0);
      pen.lineTo(x + hh + w * 0.25, 0);
      pen.lineTo(x + w * 0.25, hh);
      pen.fill();
    }
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 3;
    pen.strokeRect(1, 1, w - 2, hh - 2);
  });
  S.face(stripes, [[0.037, 0.0031, 0], [-0.037, 0.0031, 0], [-0.037, 0.0031, 0.092], [0.037, 0.0031, 0.092]], [0, 1, 0], 'lit', guard);
  hitBox(sw, 'anvil-ramp-switch-reach', 0.11, 0.09, 0.13, 0, 0.04, 0);
  own.ramp = { group: sw, toggle, guard };
}

// The radio's display on the pedestal: the frequency the keypad last set.
const FREQS = ['121.50', '243.00', '251.30', '118.10', '134.75'];
function radioFace(pen, w, h, n) {
  pen.fillStyle = '#030805';
  pen.fillRect(0, 0, w, h);
  legend(pen, `COM 1  ${FREQS[n % FREQS.length]}`, w * 0.04, h / 2, w * 0.56, h * 0.62, GREEN, 'left', MONO);
  legend(pen, 'STBY 243.00', w * 0.96, h / 2, w * 0.34, h * 0.5, CYAN, 'right', MONO);
}

// A thrust lever's grip at `at`: a fist-sized head, its thumb rest toward the hand on side `s`
// (1 port, -1 starboard), red buttons on its top.
function thrustGrip(bins, at, s) {
  cube(bins.shield, 0.05, 0.06, 0.1, ...at);
  cube(bins.shield, 0.045, 0.03, 0.04, at[0] + s * 0.012, at[1] + 0.04, at[2] + 0.03);
  for (const [dx, dz] of [[-0.012, 0.02], [0.012, 0.02], [0, -0.02]]) cube(bins.red, 0.012, 0.01, 0.012, at[0] + dx, at[1] + 0.035, at[2] + dz);
}

///////////////
// The seats, sticks and pedals
///////////////

// A bucket seat facing forward, its eye at [x, z]: rails and a base, a shell under the pan, high
// sides, a tall back leaning aft, the grey cushions, an arm each side, the belt.
function seat(bins, [x, z]) {
  const zb = z - 0.05;
  const at = (lx, ly, lz) => [x + lx, UP + ly, zb + lz];
  const [c, s] = [Math.cos(BACK_TILT), Math.sin(BACK_TILT)];
  const up = [0, c, -s];
  const fwd = [0, s, c];
  const axes = [[1, 0, 0], up, fwd];
  for (const lx of [-0.16, 0.16]) cube(bins.stringer, 0.04, 0.035, 0.72, ...at(lx, 0.018, 0));
  cube(bins.frame, 0.34, 0.28, 0.36, ...at(0, 0.18, 0.02));
  cube(bins.frame, 0.52, 0.06, 0.52, ...at(0, 0.36, 0.1));
  cube(bins.cushion, 0.44, 0.08, 0.46, ...at(0, 0.43, 0.12));
  const base = at(0, 0.38, -0.15);
  block(bins.frame, add(base, mul(up, 0.55)), axes, [0.26, 0.55, 0.035]);
  block(bins.cushion, add(add(base, mul(up, 0.47)), mul(fwd, 0.06)), axes, [0.205, 0.4, 0.03]);
  block(bins.cushion, add(add(base, mul(up, 0.98)), mul(fwd, 0.065)), axes, [0.15, 0.085, 0.035]);
  // The bucket's high sides, rising toward the back; an arm each side.
  for (const side of [-1, 1]) {
    prism(bins.frame, [[zb - 0.24, UP + 0.33], [zb + 0.36, UP + 0.33], [zb + 0.36, UP + 0.5], [zb - 0.12, UP + 0.86], [zb - 0.27, UP + 0.86]], Math.min(x + side * 0.26, x + side * 0.3), Math.max(x + side * 0.26, x + side * 0.3));
    cube(bins.shield, 0.06, 0.05, 0.3, ...at(side * 0.32, 0.64, 0.08));
    rod(bins.frame, at(side * 0.32, 0.4, 0.16), at(side * 0.32, 0.62, 0.16), 0.012, 5);
  }
  // The belt: its buckle lying on the pan, the lap straps, the shoulder straps down the back.
  cube(bins.yellow, 0.05, 0.012, 0.035, ...at(0, 0.476, 0.22));
  for (const lx of [-0.12, 0.12]) beam(bins.strap, at(lx, 0.478, 0.2), at(lx * 0.6, 0.478, -0.05), [0, 1, 0], 0.045, 0.006);
  for (const lx of [-0.09, 0.09]) beam(bins.strap, add(add(base, mul(up, 1.02)), add(mul(fwd, 0.1), [lx, 0, 0])), add(add(base, mul(up, 0.42)), add(mul(fwd, 0.095), [lx * 1.4, 0, 0])), fwd, 0.045, 0.006);
}

// A stick from its foot at `at`: the boot, the column curving back to the grip, the grip with its
// hat switch and trigger.
function stickInto(into, at) {
  const p = (x, y, z) => [at[0] + x, at[1] + y, at[2] + z];
  rod(into.shield, p(0, 0, 0), p(0, 0.1, 0), 0.055, 8);
  rod(into.shield, p(0, 0.1, 0), p(0, 0.14, 0), 0.035, 8);
  pipe(into.tube, [p(0, 0.12, 0), p(0, 0.34, -0.01), p(0, 0.5, -0.06), p(0, 0.58, -0.1)], 0.02, 8);
  block(into.tube, p(0, 0.65, -0.115), [[1, 0, 0], unit([0, 1, -0.25]), unit([0, 0.25, 1])], [0.03, 0.075, 0.035]);
  rod(into.frame, p(0, 0.72, -0.13), p(0, 0.735, -0.13), 0.012, 8);
  cube(into.red, 0.014, 0.014, 0.014, ...p(0, 0.715, -0.09));
  cube(into.frame, 0.012, 0.03, 0.012, ...p(0, 0.62, -0.08));
}

// The pedals under the panel before a seat at x: their box, the two pedals with their treads, and
// their arms.
function pedals(bins, x) {
  const axes = [[1, 0, 0], unit([0, 1, 0.45]), unit([0, -0.45, 1])];
  cube(bins.frame, 0.46, 0.12, 0.14, x, UP + 0.06, 5.86);
  for (const dx of [-0.13, 0.13]) {
    const c = [x + dx, UP + 0.17, 5.74];
    block(bins.panel, c, axes, [0.05, 0.09, 0.012]);
    for (let k = -2; k <= 2; k += 1) block(bins.frame, add(c, [0, k * 0.032, -k * 0.014 - 0.014]), axes, [0.045, 0.006, 0.004]);
    rod(bins.frame, [x + dx, UP + 0.1, 5.82], add(c, [0, -0.02, 0.02]), 0.012, 6);
  }
}

///////////////
// The side consoles and the overhead panel
///////////////

function consoles(bins, S, own, zone) {
  for (const side of [1, -1]) {
    const [x0, x1] = [side * CONSOLE.inner, side * CONSOLE.outer].sort((a, b) => a - b);
    prism(bins.panel, [[CONSOLE.aft, UP], [CONSOLE.fore, UP], [CONSOLE.fore, CONSOLE.high], [CONSOLE.aft, CONSOLE.low]], x0, x1);
    const face = S.plate(CONSOLE.outer - CONSOLE.inner, CONSOLE.fore - CONSOLE.aft, 420, (pen, w, h) => consoleFace(pen, w, h, side));
    const [a, b] = side > 0 ? [CONSOLE.outer, CONSOLE.inner] : [-CONSOLE.inner, -CONSOLE.outer];
    const y = (z) => conY(z) + 0.001;
    S.face(face, [[a, y(CONSOLE.aft), CONSOLE.aft], [b, y(CONSOLE.aft), CONSOLE.aft], [b, y(CONSOLE.fore), CONSOLE.fore], [a, y(CONSOLE.fore), CONSOLE.fore]], [0, 1, 0]);
    // The radio panels' knobs aft, the nacelle toggles forward.
    for (const [dx, z] of [[0.08, 4.12], [0.2, 4.12], [0.32, 4.12], [0.08, 4.3], [0.2, 4.3]]) {
      const px = side * (CONSOLE.inner + dx);
      rod(bins.shield, [px, conY(z), z], [px, conY(z) + 0.02, z], 0.013, 8);
    }
    for (const dx of [0.14, 0.2, 0.26, 0.32]) rod(bins.frame, [side * (CONSOLE.inner + dx), conY(4.99), 4.99], [side * (CONSOLE.inner + dx), conY(4.99) + 0.025, 5.005], 0.004, 5);
  }
  // The pilot's thrust lever on the port console: pushed forward to lift off and held forward while
  // she flies (idle); its grip at the left hand.
  const lever = new THREE.Group();
  lever.name = 'anvil-thrust';
  lever.position.set(THRUST.x, conY(THRUST.z) - 0.01, THRUST.z);
  zone.add(lever);
  const heap = { frame: bin(), shield: bin(), red: bin() };
  cube(heap.frame, 0.024, 0.14, 0.032, 0, 0.07, 0);
  thrustGrip(heap, [0, 0.16, 0.03], 1);
  for (const [name, into] of Object.entries(heap)) mesh(lever, into, surfaces()[name], `anvil-thrust-${name}`);
  hitBox(lever, 'anvil-thrust-reach', 0.14, 0.14, 0.18, 0, 0.15, 0.03);
  own.thrust = lever;
}

// A side console's top, as its pilot sees it, forward up the picture: radio and lamp panels, the
// nacelle switches; on the pilot's, the thrust lever's slot and its marks.
function consoleFace(pen, w, h, side) {
  plateFace(pen, w, h, PLATE, 200 + side);
  const span = CONSOLE.outer - CONSOLE.inner;
  const px = (dx) => (side > 0 ? 1 - dx / span : dx / span) * w;
  const py = (z) => ((CONSOLE.fore - z) / (CONSOLE.fore - CONSOLE.aft)) * h;
  for (const [za, zb, title] of [[3.98, 4.38, 'ICS   RADIO'], [4.42, 4.6, side > 0 ? 'EXT LT' : 'WIPERS'], [4.93, 5.04, 'NAC']]) {
    pen.fillStyle = '#212524';
    pen.fillRect(w * 0.04, py(zb), w * 0.92, py(za) - py(zb));
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.04, py(zb), w * 0.92, py(za) - py(zb));
    legend(pen, title, w / 2, py(zb) + h * 0.022, w * 0.8, h * 0.03, INK);
  }
  if (side > 0) {
    const sx = px(THRUST.x - CONSOLE.inner);
    pen.fillStyle = '#050606';
    pen.fillRect(sx - w * 0.04, py(THRUST.slot[1]), w * 0.08, py(THRUST.slot[0]) - py(THRUST.slot[1]));
    for (const [z, words] of [[THRUST.slot[1] - 0.02, 'MAX'], [THRUST.z, 'FLY'], [THRUST.slot[0] + 0.02, 'IDLE']]) {
      line(pen, [[sx - w * 0.09, py(z)], [sx - w * 0.06, py(z)]], INK, 2);
      legend(pen, words, sx - w * 0.2, py(z), w * 0.16, h * 0.028, INK);
    }
    legend(pen, 'THRUST', px(0.3), py(THRUST.z), w * 0.36, h * 0.034, INK);
  } else {
    readout(pen, w * 0.15, py(4.85), w * 0.7, h * 0.05, 'IFF 4000');
    legend(pen, 'CABIN PRESS', w / 2, py(4.72), w * 0.7, h * 0.03, INK);
  }
}

function overhead(bins, S, own, zone) {
  prism(bins.panel, [[OH.aft - 0.04, OH.roof], [OH.aft + 0.06, OH.low + 0.02], [OH.faceFore, OH.low], [OH.fore, OH.roof - 0.1], [OH.fore, OH.roof]], -OH.half, OH.half);
  const y = OH.low - 0.001;
  S.face(S.plate(OH.half * 2, OH.faceFore - OH.faceAft, 520, overheadFace), [[OH.half - 0.01, y, OH.faceFore], [-OH.half + 0.01, y, OH.faceFore], [-OH.half + 0.01, y, OH.faceAft], [OH.half - 0.01, y, OH.faceAft]], [0, -1, 0]);
  for (const z of OH_ROWS) for (const x of OH_COLS) rod(bins.frame, [x, OH.low, z], [x, OH.low - 0.028, z + 0.006], 0.0045, 5);
  for (const x of [-0.08, 0.08]) {
    const z = (OH_FIRE[0] + OH_FIRE[1]) / 2;
    rod(bins.red, [x, OH.low, z], [x, OH.low - 0.035, z], 0.006, 5);
    cube(bins.red, 0.06, 0.014, 0.022, x, OH.low - 0.04, z);
  }
  // The dome lamp's lens in the lamp bay aft of the face.
  rod(bins.bulb, [0, OH.low + 0.012, 4.04], [0, OH.low - 0.004, 4.04], 0.065, 12);
  rod(bins.shade, [0, OH.low + 0.016, 4.04], [0, OH.low + 0.002, 4.04], 0.078, 12);
  // The row of lighting switches the overhead control throws, all on one hinge line.
  const group = new THREE.Group();
  group.name = 'anvil-overhead';
  zone.add(group);
  const row = new THREE.Group();
  row.position.set(0, OH.low, OH_THROW.z);
  group.add(row);
  const heap = { frame: bin(), red: bin() };
  for (const x of OH_THROW.xs) {
    rod(heap.frame, [x, 0, 0], [x, -0.03, 0], 0.005, 5);
    rod(heap.red, [x, -0.03, 0], [x, -0.037, 0], 0.008, 6);
  }
  for (const [name, into] of Object.entries(heap)) mesh(row, into, surfaces()[name], `anvil-overhead-${name}`);
  row.rotation.x = 0.45;
  hitBox(group, 'anvil-overhead-reach', OH.half * 2, 0.1, OH.faceFore - OH.aft, 0, OH.low - 0.02, (OH.aft + OH.faceFore) / 2);
  own.overhead = row;
}

// The overhead panel's face, seen looking up from the seats with the head tipped back, aft up the
// picture and port to the left: the lighting
// switches the overhead control throws, a panel for each system with its switches' places and
// legends, the fire handles' panel in black and yellow.
function overheadFace(pen, w, h) {
  plateFace(pen, w, h, '#262A29', 300);
  const px = (x) => ((OH.half - x) / (OH.half * 2)) * w;
  const py = (z) => ((z - OH.faceAft) / (OH.faceFore - OH.faceAft)) * h;
  const metre = h / (OH.faceFore - OH.faceAft);
  legend(pen, 'CABIN LIGHTING', w / 2, py(OH_THROW.z + 0.05), w * 0.7, metre * 0.028, AMBER);
  for (const x of OH_THROW.xs) disc(pen, px(x), py(OH_THROW.z), metre * 0.01, '#111312');
  legend(pen, 'DAY', px(0.255), py(OH_THROW.z + 0.018), w * 0.08, metre * 0.016, INK);
  legend(pen, 'NIGHT', px(0.255), py(OH_THROW.z - 0.018), w * 0.08, metre * 0.016, INK);
  [['ELEC', 'FUEL'], ['NAC', 'ANTI ICE'], ['ENG START', 'APU']].forEach(([left, right], r) => {
    const z = OH_ROWS[r];
    const [top, bottom] = [py(z + 0.062), py(z - 0.062)];
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.03, top, w * 0.94, bottom - top);
    line(pen, [[w / 2, top], [w / 2, bottom]], 'rgba(0, 0, 0, 0.6)', 2);
    legend(pen, left, px(0.14), py(z + 0.04), w * 0.4, metre * 0.022, INK);
    legend(pen, right, px(-0.14), py(z + 0.04), w * 0.4, metre * 0.022, INK);
    for (const x of OH_COLS) {
      disc(pen, px(x), py(z), metre * 0.011, '#121413');
      legend(pen, 'ON', px(x), py(z - 0.028), w * 0.06, metre * 0.014, DIM);
    }
  });
  const [f0, f1] = [py(OH_FIRE[0]), py(OH_FIRE[1])];
  pen.fillStyle = COLOURS.yellow;
  pen.fillRect(w * 0.12, f0, w * 0.76, f1 - f0);
  pen.fillStyle = '#15130F';
  for (let x = w * 0.12; x < w * 0.88; x += (f1 - f0) * 1.2) {
    pen.beginPath();
    pen.moveTo(x, f1);
    pen.lineTo(x + (f1 - f0) * 0.6, f0);
    pen.lineTo(x + (f1 - f0) * 0.9, f0);
    pen.lineTo(x + (f1 - f0) * 0.3, f1);
    pen.fill();
  }
  pen.fillStyle = '#15130F';
  pen.fillRect(w * 0.38, f0 + (f1 - f0) * 0.2, w * 0.24, (f1 - f0) * 0.6);
  legend(pen, 'FIRE', w / 2, (f0 + f1) / 2, w * 0.2, (f1 - f0) * 0.5, COLOURS.yellow);
}

///////////////
// The bulkhead's side, the streamer and the lamps
///////////////

function bulkheadKit(bins, S) {
  const z = BULKHEAD + 0.02;
  // The hatch's frame on this side, and a grab handle beside each post.
  for (const s of [-1, 1]) {
    cube(bins.frame, 0.06, HATCH.top - UP, 0.06, s * (HATCH.half + 0.03), (UP + HATCH.top) / 2, z + 0.03);
    rod(bins.yellow, [s * (HATCH.half + 0.1), UP + 0.95, z + 0.07], [s * (HATCH.half + 0.1), UP + 1.45, z + 0.07], 0.014, 6);
    for (const y of [UP + 0.95, UP + 1.45]) rod(bins.frame, [s * (HATCH.half + 0.1), y, z], [s * (HATCH.half + 0.1), y, z + 0.075], 0.01, 5);
  }
  cube(bins.frame, HATCH.half * 2 + 0.12, 0.06, 0.06, 0, HATCH.top + 0.03, z + 0.03);
  // The code over the hatch.
  const code = S.plate(0.5, 0.12, 500, (pen, w, h) => {
    plateFace(pen, w, h, '#30353A', 400);
    legend(pen, 'AV-04', w / 2, h / 2, w * 0.7, h * 0.7, INK);
  });
  S.face(code, [[-0.25, HATCH.top + 0.08, z + 0.001], [0.25, HATCH.top + 0.08, z + 0.001], [0.25, HATCH.top + 0.2, z + 0.001], [-0.25, HATCH.top + 0.2, z + 0.001]], [0, 0, 1]);
  // Breaker panels either side of the hatch, their breakers standing out in rows.
  const wide = 0.56;
  const breakers = S.plate(wide, 0.5, 420, breakerFace);
  for (const s of [-1, 1]) {
    const [xa, xb] = [s * 0.66, s * (0.66 + wide)].sort((a, b) => a - b);
    cube(bins.panel, wide, 0.5, 0.02, (xa + xb) / 2, UP + 1.05, z + 0.01);
    S.face(breakers, [[xa, UP + 0.8, z + 0.021], [xb, UP + 0.8, z + 0.021], [xb, UP + 1.3, z + 0.021], [xa, UP + 1.3, z + 0.021]], [0, 0, 1]);
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const [x, y] = [xa + wide * (0.1 + c * 0.13), UP + 0.8 + 0.5 * (0.16 + r * 0.16)];
        rod(bins.shield, [x, y, z + 0.02], [x, y, z + 0.036], 0.0075, 5);
      }
    }
  }
  // The extinguisher in its bracket in the starboard corner, an oxygen bottle in the port one, both
  // outboard of where the feet go.
  rod(bins.red, [-1.45, UP + 0.12, z + 0.09], [-1.45, UP + 0.52, z + 0.09], 0.055, 10);
  rod(bins.shield, [-1.45, UP + 0.52, z + 0.09], [-1.45, UP + 0.6, z + 0.09], 0.022, 8);
  cube(bins.shield, 0.1, 0.02, 0.025, -1.42, UP + 0.6, z + 0.09);
  for (const y of [UP + 0.2, UP + 0.42]) cube(bins.frame, 0.13, 0.025, 0.12, -1.45, y, z + 0.08);
  rod(bins.locker, [1.45, UP + 0.05, z + 0.2], [1.45, UP + 0.7, z + 0.2], 0.075, 10);
  for (const y of [UP + 0.2, UP + 0.55]) cube(bins.frame, 0.17, 0.025, 0.2, 1.45, y, z + 0.17);
}

// A breaker panel: rows of breakers, each a ring round its place, and the circuits' names.
const CIRCUITS = ['NAV', 'COMM', 'IFF', 'MFD', 'LT', 'FUEL', 'HYD'];
function breakerFace(pen, w, h) {
  plateFace(pen, w, h, '#2A2E2D', 500);
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const [x, y] = [w * (0.1 + c * 0.13), h * (1 - (0.16 + r * 0.16))];
      disc(pen, x, y, w * 0.025, '#C9CCC4');
      disc(pen, x, y, w * 0.017, '#151716');
      legend(pen, `${CIRCUITS[c]} ${r + 1}`, x, y - h * 0.065, w * 0.12, h * 0.03, INK);
    }
  }
}

// The REMOVE BEFORE FLIGHT streamer hung from the window frame at the pilot's left hand, the words
// on both its faces running down it.
function streamer(bins, S) {
  const side = paneOf('side-port');
  const hook = add(side.points[2], add(mul(side.n, 0.07), [0, -0.02, 0.03]));
  const toward = unit([-1, 0, -0.6]);
  const right = unit(cross(toward, [0, 1, 0]));
  const [wide, long] = [0.05, 0.3];
  const region = S.plate(long, wide, 900, (pen, w, h) => {
    pen.fillStyle = '#C21E1E';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0, 0, 0, 0.2)';
    pen.fillRect(0, h * 0.86, w, h * 0.14);
    legend(pen, 'REMOVE BEFORE FLIGHT', w * 0.5, h * 0.48, w * 0.88, h * 0.62, '#FFFFFF');
  });
  const at = (a, b) => add(hook, add(mul(right, a), [0, -b, 0]));
  S.face(region, [at(-wide / 2, long), at(-wide / 2, 0.02), at(wide / 2, 0.02), at(wide / 2, long)], toward);
  S.face(region, [at(wide / 2, long), at(wide / 2, 0.02), at(-wide / 2, 0.02), at(-wide / 2, long)], mul(toward, -1));
  cube(bins.frame, 0.03, 0.025, 0.03, ...add(hook, [0, -0.005, 0]));
}

// The deck's three lamps: the dome lamp in the overhead panel, the panel's back-light, the map lamp
// on its arm off the upper wall over the pilot's left shoulder. Returns the lights by name.
function lamps(bins, zone) {
  const [dome, back, map] = L.deckLamps;
  const lights = {
    dome: new THREE.PointLight(LAMPS.deck, 2.2, 5.5, 1.5),
    panel: new THREE.PointLight(LAMPS.panel, 1.9, 3.0, 1.4),
    map: new THREE.PointLight('#FFF0D8', 1.0, 3.2, 1.6),
  };
  lights.dome.position.set(...dome);
  lights.panel.position.set(...back);
  lights.map.position.set(...map);
  for (const light of Object.values(lights)) zone.add(light);
  const root = [1.32, 3.27, map[2]];
  const head = [map[0] + 0.2, map[1] + 0.27, map[2] + 0.02];
  pipe(bins.frame, [root, [1.2, 3.25, map[2] + 0.01], head], 0.011, 6);
  rod(bins.shade, head, add(head, [-0.05, -0.06, 0.03]), 0.03, 8);
  rod(bins.bulb, add(head, [-0.05, -0.06, 0.03]), add(head, [-0.054, -0.065, 0.032]), 0.026, 8);
  cube(bins.frame, 0.06, 0.06, 0.04, ...root);
  return lights;
}

// The flight deck's floor: dark grey tread plate, its raised bars in a herringbone.
let tread = null;
function deckFloor() {
  tread ??= painted((pen, w, h) => {
    pen.fillStyle = '#3B3F3D';
    pen.fillRect(0, 0, w, h);
    const n = 16;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        pen.fillStyle = 'rgba(150, 156, 150, 0.22)';
        pen.save();
        pen.translate(((i + (j % 2) * 0.5) / n) * w, (j / n) * h);
        pen.rotate((i + j) % 2 ? 0.7 : -0.7);
        pen.fillRect(-w * 0.018, -h * 0.005, w * 0.036, h * 0.01);
        pen.restore();
      }
    }
    pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
    pen.fillRect(0, 0, w, 2);
    pen.fillRect(0, 0, 2, h);
  }, [256, 256], { rough: 0.85, metal: 0.25, bump: 0.006, metre: true });
  return tread;
}

// The seats' cushions: grey woven cloth (frame 31), quilted in squares a hand wide, mapped in metres
// so the weave keeps one size on every face. The texture repeats every quarter metre.
let cloth = null;
function seatCloth() {
  cloth ??= painted((pen, w, h) => {
    pen.fillStyle = '#7A7B76';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) {
      pen.fillStyle = (i / 4) % 2 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.08)';
      pen.fillRect(i, 0, 2, h);
      pen.fillRect(0, i, w, 2);
    }
    pen.fillStyle = 'rgba(0, 0, 0, 0.45)';
    for (const k of [0, 0.5]) {
      pen.fillRect(w * k, 0, 3, h);
      pen.fillRect(0, h * k, w, 3);
    }
  }, [128, 128], { color: '#D8D8D2', rough: 0.95, metal: 0, bump: 0.004, metre: true });
  cloth.map.repeat.set(4, 4);
  return cloth;
}

///////////////
// Building the deck
///////////////

export function build({ zones }) {
  const zone = zones.deck;
  const shared = surfaces();
  const S = sheet();
  const own = { shown: '', night: false, nudge: 0 };
  const bins = Object.fromEntries(['deckWall', 'panel', 'shield', 'frame', 'cushion', 'bulb', 'shade', 'red', 'yellow', 'stringer', 'strap', 'locker', 'hazard', 'tube'].map((name) => [name, bin()]));
  bins.bolt = bins.shield;
  const ground = bin();
  lining(bins.deckWall);
  bulkhead(bins.deckWall);
  floor(ground);
  coaming(bins.shield);
  hazardEdge(bins.hazard, [-HATCH.half, BULKHEAD + 0.09], [HATCH.half, BULKHEAD + 0.09], UP + 0.002, 0.12);
  own.panes = glazing(zone);
  frames(bins, S);
  panel(bins, S, own, zone);
  pedestal(bins, S, own, zone);
  consoles(bins, S, own, zone);
  overhead(bins, S, own, zone);
  bulkheadKit(bins, S);
  streamer(bins, S);
  own.lights = lamps(bins, zone);
  own.fill = fill(zone, 0.5, '#C9CEC8', '#2A2D2B');
  for (const s of SEATS) {
    seat(bins, s.at);
    pedals(bins, s.at[0]);
  }
  // The co-pilot's stick, fixed; the pilot's on its own pivot (deck-stick).
  stickInto(bins, [COPILOT.eye[0], UP, 5.08]);
  const stick = new THREE.Group();
  stick.name = 'anvil-stick';
  stick.position.set(HELM.eye[0], UP, 5.08);
  zone.add(stick);
  const grip = { shield: bin(), frame: bin(), red: bin(), tube: bin() };
  stickInto(grip, [0, 0, 0]);
  for (const [name, into] of Object.entries(grip)) mesh(stick, into, shared[name], `anvil-stick-${name}`);
  hitBox(stick, 'anvil-stick-reach', 0.12, 0.2, 0.14, 0, 0.64, -0.1);
  own.stick = stick;
  // The seats' reach, to sit in: the pan and the back, not the space over the pan the eye looks
  // down through at the stick.
  for (const s of SEATS) {
    const group = new THREE.Group();
    group.name = s.part;
    group.position.set(s.at[0], UP + 0.5, s.at[1] - 0.1);
    zone.add(group);
    hitBox(group, `${s.part}-pan`, 0.56, 0.5, 0.56, 0, -0.2, 0.08);
    hitBox(group, `${s.part}-back`, 0.56, 0.95, 0.14, 0, 0.42, -0.2);
  }
  mesh(zone, ground, deckFloor(), 'anvil-deck-floor');
  for (const [name, heap] of Object.entries(bins)) if (name !== 'bolt') mesh(zone, heap, name === 'cushion' ? seatCloth() : shared[name], `anvil-deck-${name}`);
  S.finish(zone);
  return own;
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'deck-pilot',
    part: 'anvil-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: take the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'deck-copilot',
    part: 'anvil-copilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's seat: sit",
    seat: { eye: COPILOT.eye, look: COPILOT.look, stand: COPILOT.stand },
  },
  {
    id: 'deck-takeoff',
    part: 'anvil-thrust',
    kind: 'lever',
    act: 'depart',
    label: 'Thrust lever: lift off',
    seconds: 0.6,
    move: (p, own) => {
      if (own) own.nudge = Math.sin(PI * p);
    },
  },
  {
    id: 'deck-home',
    part: 'anvil-home-key',
    kind: 'button',
    act: 'home',
    label: 'Nav key: take her home',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.key) own.key.position.y = pedY(PED_AT.home.at[1]) + 0.001 - 0.008 * Math.sin(PI * p);
    },
  },
  {
    id: 'deck-sessions',
    part: 'anvil-centre-display',
    kind: 'screen',
    act: 'sessions',
    label: 'Centre display: every session',
    seconds: 0.3,
  },
  {
    id: 'deck-overhead',
    part: 'anvil-overhead',
    kind: 'switch',
    label: 'Overhead panel: cabin lighting, day or night',
    tip: (own) => (own?.night ? 'Overhead panel: night lighting (click for day)' : 'Overhead panel: day lighting (click for night)'),
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.overhead) return;
      own.night = !!state?.on;
      const [from, to] = own.night ? [0.45, -0.45] : [-0.45, 0.45];
      own.overhead.rotation.x = lerp(from, to, ease(p));
    },
  },
  {
    id: 'deck-pedestal',
    part: 'anvil-pedestal',
    kind: 'button',
    label: 'Pedestal keypad: tune the radio',
    tip: (own) => `Pedestal keypad: the radio on ${FREQS[(own?.radio?.shown ?? 0) % FREQS.length]}`,
    seconds: 0.3,
    move: (p, own, state) => {
      const radio = own?.radio;
      const count = state?.count ?? 0;
      if (!radio || p < 0.5 || radio.shown === count) return;
      radio.shown = count;
      const { image } = radio.texture;
      radioFace(image.getContext('2d'), image.width, image.height, count);
      radio.texture.needsUpdate = true;
    },
  },
  {
    id: 'deck-rampswitch',
    part: 'anvil-ramp-switch',
    kind: 'switch',
    // No act: the doors swing shut again behind an owner further than 7 m from the doorway
    // (cabin.js), so the flight deck's switch only lifts its guard; the ramp is worked at the crew
    // chief's lever aft.
    label: "Ramp switch, under its guard: lift the guard (the crew chief's lever works the ramp)",
    seconds: 1.2,
    move: (p, own) => {
      if (own?.ramp) own.ramp.guard.rotation.x = -1.9 * (p < 0.3 ? ease(p / 0.3) : p > 0.7 ? 1 - ease((p - 0.7) / 0.3) : 1);
    },
  },
  {
    id: 'deck-stick',
    part: 'anvil-stick',
    kind: 'lever',
    label: 'Stick: the flight controls',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.stick) return;
      own.stick.rotation.x = 0.16 * Math.sin(TAU * p);
      own.stick.rotation.z = 0.12 * Math.sin(TAU * p * 2);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const DOME = new THREE.Color(LAMPS.deck);
const BURN = new THREE.Color(LAMPS.burn);
const CAUTION_OFF = new THREE.Color('#4A3626');
const CAUTION_ON = new THREE.Color('#FFFFFF');

// The centre display redrawn when the sessions change; the master caution lamps blinking while a
// session waits on the owner; the thrust lever forward while she flies, the ramp switch thrown
// while the ramp is open; the dome lamp dimmed for night and warmed by the boost; the fill on only
// while the owner is on the deck.
export function idle(t, own, drive = {}) {
  if (!own?.texture) return;
  gate({ deck: own.fill }, drive);
  const key = sessionKey(drive);
  if (key !== own.shown) {
    own.shown = key;
    const { image } = own.texture;
    sessionList(image.getContext('2d'), image.width, image.height, drive);
    own.texture.needsUpdate = true;
  }
  own.caution.color.copy(blink(t, drive.cloister) ? CAUTION_ON : CAUTION_OFF);
  const flying = drive.phase && drive.phase !== 'docked' ? clamp(drive.flight ?? 1) : 0;
  own.thrust.rotation.x = 0.5 * Math.max(flying, 0.6 * (own.nudge ?? 0));
  own.ramp.toggle.rotation.x = lerp(-0.5, 0.5, ease(drive.ajar ?? 0));
  own.lights.dome.color.copy(DOME).lerp(BURN, drive.phase === 'jump' ? 0.6 : 0);
  own.lights.dome.intensity = own.night ? 0.25 : 2.2;
  own.lights.map.intensity = own.night ? 0.35 : 1.0;
}

// Nothing is hung round the hull while boarding: the flight deck is seen through the hull's glass.
export function cockpit() {
  return {};
}
