// The glass way, behind its sonic door (kit.js has the room's coordinates): a low bronze passage gives
// on a Victorian gallery of iron and glass hung in open space, five bays of great round windows under
// a glazed vault, its floor of etched glass laid over the void; and at its end, through a deep arch, a
// round pavilion under a dome with a cut glass fountain playing in it. The panes are drawn solid, and
// what is beyond them is worked out along each line of sight (glass-light.js), as is the sunlight that
// comes in through them, so the bars of every window lie across the floor and move over it.
import { THREE, std, canvasTex, heap, scatter, shadows } from './kit.js';
import { glasslight, WAY, ROUND, NECK, DADO, HEAD, WINDOW, DRUMLIGHT, PURLINS, HOOPS, CROWN, LAMPS } from './glass-light.js';
import { gallifreyan, disc, ring, TAU } from '../../kit.js';
import { reliefOf } from '../../props/bedroom-kit.js';

const UP = 0.004;                                     // the floor, clear of what runs under the door
const PORTAL = { half: 1.1, spring: 1.8 };            // the passage in from the door
const { cos, sin, PI } = Math;
const bayAt = (k) => WAY.from - (k + 0.5) * WAY.bay;  // the middle of bay k
const ribAt = (k) => WAY.from - k * WAY.bay;

///////////////
// Castings
///////////////

// A section run along a line of stations. The section is [[out, across], ...], in order across, its
// outside on the side away from the wall; a station is { at, out, side }, where it stands and which
// way those two go there. Corners sharper than 40 degrees stay sharp. Each corner's uv.x says how
// deep in a hollow it lies, or below nothing how proud an edge, for the grime and the wear.
function cast(section, stations, { closed = false, ends = 0.5 } = {}) {
  const parts = [];
  for (let j = 0; j + 1 < section.length; j += 1) {
    const [da, db] = [section[j + 1][0] - section[j][0], section[j + 1][1] - section[j][1]];
    const l = Math.hypot(da, db) || 1e-6;
    parts.push([db / l, -da / l]);
  }
  const corner = section.map((_, j) => {
    const [p, q] = [parts[j - 1], parts[j]];
    if (!p || !q) return { p: p ?? q, q: q ?? p, deep: ends };
    const turn = Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]);
    const deep = Math.max(-1, Math.min(1, -turn / 1.1));
    if (Math.abs(turn) > 0.7) return { p, q, deep };
    const l = Math.hypot(p[0] + q[0], p[1] + q[1]);
    const m = [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
    return { p: m, q: m, deep };
  });
  const count = closed ? stations.length : stations.length - 1;
  const size = count * parts.length * 6;
  const [position, normal, uv] = [new Float32Array(size * 3), new Float32Array(size * 3), new Float32Array(size * 2)];
  let n = 0;
  const spot = (s, j, m) => {
    const [a, b] = section[j];
    for (let k = 0; k < 3; k += 1) {
      position[n * 3 + k] = s.at[k] + s.out[k] * a + s.side[k] * b;
      normal[n * 3 + k] = s.out[k] * m[0] + s.side[k] * m[1];
    }
    uv[n * 2] = corner[j].deep;
    n += 1;
  };
  for (let i = 0; i < count; i += 1) {
    const [s, t] = [stations[i], stations[(i + 1) % stations.length]];
    for (let j = 0; j < parts.length; j += 1) {
      const [m0, m1] = [corner[j].q, corner[j + 1].p];
      const from = n;
      spot(s, j, m0); spot(s, j + 1, m1); spot(t, j + 1, m1);
      spot(s, j, m0); spot(t, j + 1, m1); spot(t, j, m0);
      // Each pair of faces wound to look the way its corners do.
      let look = 0;
      for (let f = from * 3; f < (from + 6) * 3; f += 9) {
        const [ux, uy, uz] = [position[f + 3] - position[f], position[f + 4] - position[f + 1], position[f + 5] - position[f + 2]];
        const [vx, vy, vz] = [position[f + 6] - position[f], position[f + 7] - position[f + 1], position[f + 8] - position[f + 2]];
        look += (uy * vz - uz * vy) * normal[from * 3] + (uz * vx - ux * vz) * normal[from * 3 + 1] + (ux * vy - uy * vx) * normal[from * 3 + 2];
      }
      if (look < 0) for (const [a, b] of [[1, 2], [4, 5]]) {
        for (const [list, w] of [[position, 3], [normal, 3], [uv, 2]]) for (let k = 0; k < w; k += 1) {
          const [x, y] = [(from + a) * w + k, (from + b) * w + k];
          [list[x], list[y]] = [list[y], list[x]];
        }
      }
    }
  }
  return made(position, normal, uv);
}
function made(position, normal, uv) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}
// Turned on a lathe about the upright: [[radius, height], ...] from the foot up, all round or a part.
const turned = (section, sides = 24, from = 0, sweep = TAU) => cast(section, Array.from({ length: sweep >= TAU ? sides : sides + 1 }, (_, i) => {
  const a = from + (i / sides) * sweep;
  return { at: [0, 0, 0], out: [sin(a), 0, cos(a)], side: [0, 1, 0] };
}), { closed: sweep >= TAU });
// A round bar of radius r along points, and a ring of one.
function tube(points, r, segs = 12, sides = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const g = new THREE.TubeGeometry(curve, segs, r, sides, closed);
  return bare(g);
}
const hoop = (r, thick, round = 24, sides = 5) => bare(new THREE.TorusGeometry(r, thick, sides, round));
const ball = (r, w = 8, h = 6) => bare(new THREE.SphereGeometry(r, w, h));
// A shape of three's own, neither hollow nor worn.
function bare(geometry) {
  const uv = geometry.attributes.uv;
  if (uv) uv.array.fill(0);
  return geometry;
}
// The four sides of a box w by d about the upright, their corners eased by e, for a section to run round.
function boxed(w, d, e = 0.01) {
  const [x, z] = [w / 2, d / 2];
  const sides = [[[x, z - e], [x, -z + e], [1, 0]], [[x - e, -z], [-x + e, -z], [0, -1]], [[-x, -z + e], [-x, z - e], [-1, 0]], [[-x + e, z], [x - e, z], [0, 1]]];
  return sides.flatMap(([a, b, out]) => [a, b].map((p) => ({ at: [p[0], 0, p[1]], out: [out[0], 0, out[1]], side: [0, 1, 0] })));
}
// The three of them that show on what stands against a wall, its back to -x.
const fronted = (w, d, e = 0.01) => { const all = boxed(w, d, e); return [6, 7, 0, 1, 2, 3].map((i) => all[i]); };
const block = (w, h, d, e = 0.01) => cast([[0, 0], [0, h - e], [-e, h], [-Math.min(w, d) / 2, h]], boxed(w, d, e), { closed: true, ends: 0 });

// A flat sheet through pairs of points { at, to }, each with the way it faces, its uv in metres (or as given).
function sheet(rows) {
  const [position, normal, uv] = [[], [], []];
  let run = 0;
  const us = rows.map((p, i) => { if (i) run += Math.hypot(...p.at.map((v, k) => v - rows[i - 1].at[k])); return p.u ?? run; });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [p, q] = [rows[i], rows[i + 1]];
    const [lp, lq] = [p, q].map((r) => Math.hypot(...r.to.map((v, k) => v - r.at[k])));
    const v = (r, l, end) => (end ? r.v1 ?? l : r.v0 ?? 0);
    const a = [[p.at, p.out, [us[i], v(p, lp, 0)]], [q.at, q.out, [us[i + 1], v(q, lq, 0)]], [q.to, q.out, [us[i + 1], v(q, lq, 1)]], [p.to, p.out, [us[i], v(p, lp, 1)]]];
    const e = [0, 1, 2].map((k) => a[1][0][k] - a[0][0][k]);
    const f = [0, 1, 2].map((k) => a[3][0][k] - a[0][0][k]);
    const look = (e[1] * f[2] - e[2] * f[1]) * p.out[0] + (e[2] * f[0] - e[0] * f[2]) * p.out[1] + (e[0] * f[1] - e[1] * f[0]) * p.out[2];
    for (const k of look >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { position.push(...a[k][0]); normal.push(...a[k][1]); uv.push(...a[k][2]); }
  }
  return made(new Float32Array(position), new Float32Array(normal), new Float32Array(uv));
}
// A flat face w by h, its uv in metres.
function paper(w, h) {
  const face = new THREE.PlaneGeometry(w, h);
  const uv = face.attributes.uv;
  for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return face;
}

///////////////
// The lines the iron is laid along
///////////////

// The passage's side s about the middle of bay k, up its wall and on over its vault; the drum's bay
// k, and the dome's: a point on the glass there, and the way in from it.
const sideOf = (s, k) => (u, v) => {
  const z = bayAt(k) - u;
  if (v <= WAY.spring) return { at: [s * WAY.half, v, z], out: [-s, 0, 0] };
  const a = (v - WAY.spring) / WAY.half;
  return { at: [s * WAY.half * cos(a), WAY.spring + WAY.half * sin(a), z], out: [-s * cos(a), -sin(a), 0] };
};
const drumOf = (k) => (u, v) => {
  const a = (k + 0.5) * ROUND.step + u / ROUND.r;
  return { at: [ROUND.r * sin(a), v, ROUND.at + ROUND.r * cos(a)], out: [-sin(a), 0, -cos(a)] };
};
const domeOf = (k) => (u, b) => {
  const a = (k + 0.5) * ROUND.step + u;
  const w = cos(b);
  return { at: [ROUND.r * w * sin(a), ROUND.drum + ROUND.r * sin(b), ROUND.at + ROUND.r * w * cos(a)], out: [-w * sin(a), -sin(b), -w * cos(a)] };
};
// A section laid along a line drawn on one of them.
function laid(on, line, section, closed = false) {
  const n = line.length;
  const at = line.map(([u, v]) => on(u, v));
  return cast(section, at.map((s, i) => {
    const [p, q] = [at[closed ? (i + n - 1) % n : Math.max(0, i - 1)].at, at[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].at];
    const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const o = s.out;
    const side = [o[1] * t[2] - o[2] * t[1], o[2] * t[0] - o[0] * t[2], o[0] * t[1] - o[1] * t[0]];
    const l = Math.hypot(...side) || 1;
    return { ...s, side: side.map((v) => v / l) };
  }), { closed });
}
const round = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * TAU), y + r * sin((i / n) * TAU)]);
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
// The outline of an arch "half" wide each way that springs at "spring", from its right foot over.
const archOf = (half, spring, n) => [[half, 0], [half, spring * 0.5], ...steps(0, PI, n).map((a) => [half * cos(a), spring + half * sin(a)]), [-half, spring * 0.5], [-half, 0]];
// A moulding round such an arch in the face at z(x), looking the way "look" (1 toward the door).
function archivolt(half, spring, section, n, look, z) {
  const line = archOf(half, spring, n);
  return cast(section, line.map(([x, y], i) => {
    const a = i < 2 ? 0 : i > n + 2 ? PI : ((i - 2) / n) * PI;
    return { at: [x, y, z(x)], out: [0, 0, look], side: [cos(a), sin(a), 0] };
  }));
}

// The sections: [out from the glass, across].
const both = (half) => [...half, ...half.slice().reverse().map(([a, b]) => [a, -b])];
const RIM = both([[0, -0.056], [0.040, -0.052], [0.050, -0.036], [0.027, -0.018]]);
const RIM_SMALL = both([[0, -0.044], [0.04, -0.032], [0.024, -0.010]]);
const CAME = (w, h = 0.018) => [[0, -w], [h, 0], [0, w]];
const BAR = (w, h = 0.034) => both([[0, -w], [h * 0.6, -w], [h, -w * 0.35]]);
const RIB = both([[0, -0.09], [0.046, -0.078], [0.036, -0.045], [0.125, -0.032], [0.172, -0.05]]);
const PLATE = both([[0, -0.11], [0.05, -0.11], [0.066, -0.094]]);
const ARCHIVOLT = [[0, -0.005], [0.07, 0.015], [0.042, 0.042], [0.056, 0.06], [0.040, 0.078], [0.056, 0.097], [0.042, 0.118], [0.08, 0.152], [0, 0.2]];
const SKIRT = [[0.055, 0], [0.055, 0.075], [0.035, 0.1], [0.018, 0.108]];
const SILL = [[0.018, 0.535], [0.05, 0.55], [0.085, 0.575], [0.1, 0.6], [0.095, 0.626], [0.05, 0.638], [0, 0.638]];
const CORNICE = [[0, 2.885], [0.045, 2.89], [0.06, 2.92], [0.095, 2.95], [0.095, 2.985], [0.13, 3.02], [0.13, 3.055], [0.06, 3.085], [0, 3.11]];

///////////////
// Drawings
///////////////

const PAGE = typeof globalThis.document?.createElementNS === 'function';
const wrapped = (texture, w = 1, h = 1) => {
  if (!texture) return null;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / w, 1 / h);
  return texture;
};
const grey = (v) => { const k = Math.round(255 * v); return 'rgb(' + k + ',' + k + ',' + k + ')'; };
const speck = (pen, w, h, count, inks, big = 3) => {
  for (let k = 0; k < count; k += 1) {
    pen.fillStyle = inks[k % inks.length];
    const s = 0.6 + big * scatter(k * 1.7) ** 3;
    pen.fillRect(scatter(k) * w, scatter(k + 0.4) * h, s * (1 + 2 * scatter(k + 0.8)), s);
  }
};

// The cast panel under each window: a border of beads, a band of linked rings with a rose at its
// middle. Its height and its colour from the same strokes, gold where hands and cloths have rubbed it.
function drawDado(pen, w, h, what) {
  const tall = what === 'height';
  const [low, mid, high] = tall ? [grey(0.18), grey(0.5), grey(0.95)] : ['#2A1C10', '#5C4026', '#C8965A'];
  const k = h / 0.44;                                 // pixels to the metre
  pen.fillStyle = mid;
  pen.fillRect(0, 0, w, h);
  const panel = (x0, x1) => {
    pen.fillStyle = low;
    pen.fillRect(x0, 0.05 * k, x1 - x0, 0.34 * k);
    pen.lineWidth = 0.012 * k;
    pen.strokeStyle = high;
    pen.strokeRect(x0 + 0.012 * k, 0.062 * k, x1 - x0 - 0.024 * k, 0.316 * k);
    for (let x = x0 + 0.04 * k; x < x1 - 0.03 * k; x += 0.026 * k) for (const y of [0.088, 0.352]) { pen.fillStyle = high; disc(pen, x, y * k, 0.0075 * k); }
  };
  const [a, b, m] = [0.18 * k, w - 0.18 * k, w / 2];
  panel(a, m - 0.25 * k);
  panel(m + 0.25 * k, b);
  panel(m - 0.21 * k, m + 0.21 * k);
  const line = (r, x, y, wide) => {
    pen.lineWidth = wide;
    pen.strokeStyle = tall ? grey(0.55) : '#6E4C2C';
    ring(pen, x, y, r);
    pen.lineWidth = wide * 0.5;
    pen.strokeStyle = high;
    ring(pen, x, y, r);
  };
  for (const [x0, x1] of [[a, m - 0.25 * k], [m + 0.25 * k, b]]) {
    const n = Math.floor((x1 - x0 - 0.1 * k) / (0.125 * k));
    const from = (x0 + x1) / 2 - ((n - 1) / 2) * 0.125 * k;
    for (let i = 0; i < n; i += 1) {
      const x = from + i * 0.125 * k;
      line(0.085 * k, x, 0.22 * k, 0.018 * k);
      pen.fillStyle = high;
      disc(pen, x, 0.22 * k, 0.02 * k);
      if (i + 1 < n) for (const y of [0.13, 0.31]) disc(pen, x + 0.0625 * k, y * k, 0.013 * k);
    }
  }
  line(0.13 * k, m, 0.22 * k, 0.022 * k);
  for (let i = 0; i < 8; i += 1) {
    const t = (i / 8) * TAU;
    pen.fillStyle = high;
    pen.beginPath();
    pen.ellipse(m + cos(t) * 0.062 * k, 0.22 * k + sin(t) * 0.062 * k, 0.045 * k, 0.018 * k, t, 0, TAU);
    pen.fill();
    pen.strokeStyle = low;
    pen.lineWidth = 0.004 * k;
    pen.beginPath();
    pen.moveTo(m + cos(t) * 0.03 * k, 0.22 * k + sin(t) * 0.03 * k);
    pen.lineTo(m + cos(t) * 0.1 * k, 0.22 * k + sin(t) * 0.1 * k);
    pen.stroke();
  }
  pen.fillStyle = high;
  disc(pen, m, 0.22 * k, 0.026 * k);
  if (!tall) speck(pen, w, h, 900, ['rgba(20,12,6,0.4)', 'rgba(210,160,96,0.25)', 'rgba(60,120,96,0.28)'], 5);
}

// The bronze the ends and the passage in are plated with: riveted plates a metre by half, a few
// great rings of old writing cut in them. Two metres square, tiled.
function drawPlates(pen, w, h, what) {
  const tall = what === 'height';
  const k = w / 2;
  pen.fillStyle = tall ? grey(0.6) : '#57432E';
  pen.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j += 1) for (let i = -1; i < 2; i += 1) {
    const [x, y] = [(i + (j % 2) * 0.5) * k, j * 0.5 * k];
    if (!tall) { pen.fillStyle = ['rgba(130,98,62,0.22)', 'rgba(40,28,18,0.22)', 'rgba(104,84,58,0.2)'][(i + j * 2 + 3) % 3]; pen.fillRect(x, y, k, 0.5 * k); }
    pen.strokeStyle = tall ? grey(0.15) : '#1C110A';
    pen.lineWidth = 0.008 * k;
    pen.strokeRect(x, y, k, 0.5 * k);
    for (let r = 0; r < 20; r += 1) {
      const [px, py] = r < 12 ? [x + (0.04 + (r % 6) * 0.184) * k, y + (r < 6 ? 0.035 : 0.465) * k] : [x + (r < 16 ? 0.04 : 0.96) * k, y + (0.035 + ((r % 4) + 0.5) * 0.107) * k];
      pen.fillStyle = tall ? grey(0.4) : '#2A190E';
      disc(pen, px, py + 0.002 * k, 0.0125 * k);
      pen.fillStyle = tall ? grey(1) : '#B98C58';
      disc(pen, px, py, 0.0095 * k);
    }
  }
  const cut = tall ? 'rgba(20,20,20,0.55)' : 'rgba(24,14,8,0.5)';
  gallifreyan(pen, w * 0.5, h * 0.5, w * 0.2, cut, 3);
  gallifreyan(pen, w * 0.06, h * 0.14, w * 0.13, cut, 6);
  gallifreyan(pen, w * 1.06, h * 0.14, w * 0.13, cut, 6);
  if (tall) return;
  // Runs of damp and verdigris from the seams.
  for (let s = 0; s < 34; s += 1) {
    const [x, y, l] = [scatter(s) * w, Math.floor(scatter(s + 0.3) * 4) * 0.5 * k, (0.08 + 0.3 * scatter(s + 0.6)) * k];
    const g = pen.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, s % 3 ? 'rgba(22,14,8,0.38)' : 'rgba(74,120,98,0.3)');
    g.addColorStop(1, 'rgba(22,14,8,0)');
    pen.fillStyle = g;
    pen.fillRect(x, y, 2 + 9 * scatter(s + 0.9), l);
  }
  speck(pen, w, h, 1800, ['rgba(20,12,6,0.35)', 'rgba(200,150,90,0.2)', 'rgba(90,60,36,0.4)'], 4);
}

// The floor, from the passage's middle out to its wall (2.5 m across, 3 m along): glass (left clear)
// in brass strips, a band of encaustic tiles between borders, and the iron grating along the wall.
const INKS = { cream: ['#B5A380', '#A89672', '#BFAE8C'], red: ['#6E3322', '#632C1D', '#793B28'], blue: ['#232D40', '#1D2636', '#2A354B'], black: ['#1B1713', '#221C17', '#16120F'], buff: ['#94703E', '#886536', '#A07B48'], teal: ['#2A4541', '#243C39', '#314F4A'] };
const inkOf = (name, k) => INKS[name][Math.floor(scatter(k * 3.7 + name.length) * 3)];
// One tile of a corners, its edge sunk a little: draw(points, ink) for colour or height.
function tiler(pen, what, grout) {
  return (points, ink, k) => {
    const [cx, cy] = [0, 1].map((q) => points.reduce((s, p) => s + p[q], 0) / points.length);
    const shape = (pull) => { pen.beginPath(); points.forEach(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; pen.lineTo(x + ((cx - x) / l) * pull, y + ((cy - y) / l) * pull); }); pen.closePath(); pen.fill(); };
    if (what === 'height') { pen.fillStyle = grey(0.62 + 0.1 * scatter(k * 1.3)); shape(grout); pen.fillStyle = grey(0.8 + 0.12 * scatter(k * 2.1)); shape(grout * 2.4); return; }
    pen.fillStyle = inkOf(ink, k);
    shape(grout);
  };
}
function drawFloor(pen, w, h, what) {
  const [kx, ky] = [w / 2.5, h / 3];
  const tall = what === 'height';
  pen.clearRect(0, 0, w, h);
  const fill = (x0, x1, ink) => { pen.fillStyle = ink; pen.fillRect(x0 * kx, 0, (x1 - x0) * kx, h); };
  if (tall) fill(0, 2.5, grey(0.5));
  // The brass strips the glass is set in, one down the middle and one across every metre and a half.
  const strip = tall ? grey(0.75) : '#A87A3C';
  fill(0, 0.028, strip);
  fill(1.33, 1.375, strip);
  pen.fillStyle = strip;
  for (const y of [0, 1.5, 3]) pen.fillRect(0, (y - 0.028) * ky, 1.35 * kx, 0.056 * ky);
  for (const y of [0, 1.5, 3]) for (const x of [0, 1.33]) {
    pen.fillStyle = tall ? grey(0.9) : '#D2A25C';
    pen.beginPath();
    pen.ellipse(x * kx, y * ky, 0.075 * kx, 0.075 * ky, 0, 0, TAU);
    pen.fill();
    pen.strokeStyle = tall ? grey(0.4) : '#5A3C1C';
    pen.lineWidth = 0.008 * kx;
    pen.beginPath();
    pen.ellipse(x * kx, y * ky, 0.052 * kx, 0.052 * ky, 0, 0, TAU);
    pen.stroke();
  }
  // The tiles.
  fill(1.375, 1.935, tall ? grey(0.35) : '#2A211A');
  const lay = tiler(pen, what, 0.0035 * kx);
  const P = (x, y) => [x * kx, y * ky];
  let k = 0;
  for (const [x0, x1] of [[1.38, 1.44], [1.87, 1.93]]) for (let y = 0; y < 3 - 1e-6; y += 0.1) {
    k += 1;
    lay([P(x0, y), P(x1, y + 0.05), P(x0, y + 0.1)], 'black', k);
    lay([P(x0, y), P(x1, y), P(x1, y + 0.05)], 'cream', k + 0.3);
    lay([P(x0, y + 0.1), P(x1, y + 0.05), P(x1, y + 0.1)], 'cream', k + 0.6);
  }
  for (let i = 0; i < 2; i += 1) for (let j = 0; j < 14; j += 1) {
    k += 1;
    const s = 3 / 14;
    const [x, y] = [1.4475 + (i + 0.5) * 0.2075, (j + 0.5) * s];
    const [a, b] = [0.2075 / 2, s / 2];
    const c = 0.4142;
    // An eight-pointed star in a square: corners, sides, points, the middle.
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lay([P(x + sx * a, y + sy * b), P(x + sx * a, y + sy * b * c), P(x + sx * a * c, y + sy * b * c), P(x + sx * a * c, y + sy * b)], (i + j) % 2 ? 'blue' : 'teal', k * 9 + sx + sy * 3);
    for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = (p, q) => P(x + (ux * p - uy * q) * a, y + (uy * p + ux * q) * b);
      lay([v(1, c), v(1, 0), v(c, c)], 'cream', k * 5 + ux);
      lay([v(1, -c), v(1, 0), v(c, -c)], 'cream', k * 5 + uy + 0.5);
      lay([v(1, 0), v(c, c), v(c, -c)], 'red', k * 7 + ux * 2 + uy);
    }
    lay([P(x + a * c, y + b * c), P(x + a * c, y - b * c), P(x - a * c, y - b * c), P(x - a * c, y + b * c)], 'black', k * 11);
    pen.fillStyle = tall ? grey(0.8) : inkOf('buff', k);
    pen.beginPath();
    pen.ellipse(x * kx, y * ky, a * 0.26 * kx, b * 0.26 * ky, 0, 0, TAU);
    pen.fill();
  }
  fill(1.935, 1.972, strip);
  // The grating: a cast lattice of rings and crosses over the dark.
  fill(1.972, 2.5, tall ? grey(0.05) : '#050302');
  const iron = tall ? grey(0.7) : '#4A3421';
  pen.strokeStyle = iron;
  for (let j = 0; j < 30; j += 1) for (let i = 0; i < 6; i += 1) {
    const [x, y] = [(1.99 + i * 0.1) * kx, (j + 0.5) * 0.1 * ky];
    pen.lineWidth = 0.013 * kx;
    pen.beginPath();
    pen.ellipse(x, y, 0.043 * kx, 0.043 * ky, 0, 0, TAU);
    pen.stroke();
    pen.lineWidth = 0.009 * kx;
    pen.beginPath();
    pen.moveTo(x - 0.05 * kx, y - 0.05 * ky);
    pen.lineTo(x + 0.05 * kx, y + 0.05 * ky);
    pen.moveTo(x + 0.05 * kx, y - 0.05 * ky);
    pen.lineTo(x - 0.05 * kx, y + 0.05 * ky);
    pen.stroke();
    pen.fillStyle = tall ? grey(0.95) : '#7A5832';
    disc(pen, x, y, 0.013 * kx);
  }
  pen.fillStyle = iron;
  for (const y of [0, 1, 2, 3]) pen.fillRect(1.972 * kx, (y - 0.016) * ky, 0.6 * kx, 0.032 * ky);
  if (!tall) {
    pen.save();
    pen.beginPath();
    pen.rect(1.375 * kx, 0, 0.56 * kx, h);
    pen.clip();
    speck(pen, w, h, 4200, ['rgba(16,10,6,0.35)', 'rgba(230,205,160,0.18)', 'rgba(16,10,6,0.25)'], 3);
    pen.restore();
  }
}
// The pavilion's floor, one ninth of it: across, round the fountain; up, out from 0.85 m to 2.5.
function drawRose(pen, w, h, what) {
  const tall = what === 'height';
  const Y = (r) => h * (1 - (r - 0.85) / 1.65);
  const X = (u) => ((u + 1) / 2) * w;                 // -1 to 1 across the ninth
  pen.clearRect(0, 0, w, h);
  const band = (r0, r1, ink) => { pen.fillStyle = ink; pen.fillRect(0, Y(r1), w, Y(r0) - Y(r1)); };
  if (tall) band(0.85, 2.5, grey(0.5));
  const strip = tall ? grey(0.75) : '#A87A3C';
  const ground = tall ? grey(0.35) : '#2A211A';
  const lay = tiler(pen, what, 0.004 * (w / 1.3));
  let k = 500;
  const teeth = (r0, r1, n, a, b) => { for (let i = 0; i < n; i += 1) { k += 1; const [u, v, m] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n, -1 + (2 * i + 1) / n]; lay([[X(u), Y(r0)], [X(v), Y(r0)], [X(m), Y(r1)]], a, k); lay([[X(u), Y(r0)], [X(m), Y(r1)], [X(u), Y(r1)]], b, k + 0.2); lay([[X(v), Y(r0)], [X(m), Y(r1)], [X(v), Y(r1)]], b, k + 0.4); } };
  band(0.85, 1.06, ground);
  teeth(0.9, 1.03, 4, 'blue', 'cream');
  band(1.03, 1.06, strip);
  // Petals of glass, two to a ninth, and mosaic between their heads.
  band(1.92, 2.5, ground);
  for (let i = 0; i < 26; i += 1) for (let j = 0; j < 9; j += 1) {
    k += 1;
    const [u, r] = [-1 + (2 * (i + 0.5)) / 26, 1.62 + (j + 0.5) * 0.034];
    const m = Math.abs((((u + 1) % 1) - 0.5) * 2);
    if (r < 1.62 + 0.3 * Math.sqrt(Math.max(0, 1 - m * m)) + 0.02) continue;
    lay([[X(u - 0.036), Y(r - 0.016)], [X(u + 0.036), Y(r - 0.016)], [X(u + 0.036), Y(r + 0.016)], [X(u - 0.036), Y(r + 0.016)]], scatter(k * 1.9) < 0.12 ? 'buff' : scatter(k * 2.9) < 0.6 ? 'blue' : 'teal', k);
  }
  pen.strokeStyle = strip;
  for (const c of [-0.5, 0.5]) {
    pen.lineWidth = 0.028 * (w / 1.1);
    pen.beginPath();
    pen.moveTo(X(c - 0.5), Y(1.03));
    pen.lineTo(X(c - 0.5), Y(1.62));
    for (let i = 0; i <= 20; i += 1) { const a = PI - (i / 20) * PI; pen.lineTo(X(c + 0.5 * cos(a)), Y(1.62 + 0.3 * sin(a))); }
    pen.lineTo(X(c + 0.5), Y(1.03));
    pen.stroke();
  }
  band(1.92, 1.95, strip);
  for (let i = 0; i < 9; i += 1) {
    k += 1;
    const m = -1 + (2 * (i + 0.5)) / 9;
    const [a, b, r0, r1] = [m - 1 / 9, m + 1 / 9, 1.96, 2.2];
    const mid = (r0 + r1) / 2;
    lay([[X(m), Y(r0)], [X(b), Y(mid)], [X(m), Y(r1)], [X(a), Y(mid)]], i % 2 ? 'red' : 'teal', k);
    for (const [u, v] of [[a, r0], [b, r0], [a, r1], [b, r1]]) lay([[X(u), Y(v)], [X(m), Y(v)], [X(u), Y(mid)]], 'cream', k + u + v);
    pen.fillStyle = tall ? grey(0.85) : inkOf('buff', k);
    pen.beginPath();
    pen.ellipse(X(m), Y(mid), w * 0.018, h * 0.022, 0, 0, TAU);
    pen.fill();
  }
  band(2.2, 2.225, strip);
  teeth(2.23, 2.32, 12, 'black', 'cream');
  band(2.325, 2.35, strip);
  band(2.35, 2.5, tall ? grey(0.6) : '#3A2918');
  if (!tall) speck(pen, w, Y(1.94), 1500, ['rgba(16,10,6,0.35)', 'rgba(230,205,160,0.18)'], 3);
}
// A round of the old writing, finely cut: words as circles let into a double ring, each with its own
// smaller marks, dots and lines from one to another.
function script(pen, x, y, r, seed) {
  const cutting = (wide, a = 0.95) => { pen.lineWidth = r * wide; pen.strokeStyle = 'rgba(255,255,255,' + a + ')'; };
  cutting(0.022); ring(pen, x, y, r);
  cutting(0.010); ring(pen, x, y, r * 0.955);
  cutting(0.008, 0.7); ring(pen, x, y, r * 0.80);
  const n = 5 + (seed % 3);
  const words = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + seed; const d = r * (0.56 + 0.08 * scatter(seed + i)); return [x + cos(a) * d, y + sin(a) * d, r * (0.15 + 0.10 * scatter(seed * 2 + i)), a]; });
  words.forEach(([cx, cy, q, a], i) => {
    cutting(0.014); ring(pen, cx, cy, q);
    cutting(0.007, 0.8); ring(pen, cx, cy, q * 0.86);
    const kind = Math.floor(scatter(seed * 5 + i) * 4);
    if (kind === 0) { cutting(0.010); ring(pen, cx + cos(a) * q * 0.4, cy + sin(a) * q * 0.4, q * 0.38); }
    if (kind === 1) for (const e of [-0.5, 0, 0.5]) { pen.fillStyle = 'rgba(255,255,255,0.9)'; disc(pen, cx + cos(a + e) * q * 0.62, cy + sin(a + e) * q * 0.62, q * 0.085); }
    if (kind === 2) { cutting(0.008); ring(pen, cx, cy, q * 0.5); pen.fillStyle = 'rgba(255,255,255,0.45)'; disc(pen, cx, cy, q * 0.5); }
    if (kind === 3) { cutting(0.009); pen.beginPath(); pen.arc(cx + cos(a) * q, cy + sin(a) * q, q * 0.55, a + PI * 0.62, a + PI * 1.38); pen.stroke(); }
    const [nx, ny, nq] = words[(i + 2) % n];
    const l = Math.hypot(nx - cx, ny - cy);
    cutting(0.007, 0.75);
    pen.beginPath();
    pen.moveTo(cx + ((nx - cx) / l) * q, cy + ((ny - cy) / l) * q);
    pen.lineTo(nx - ((nx - cx) / l) * nq, ny - ((ny - cy) / l) * nq);
    pen.stroke();
    cutting(0.009);
    pen.beginPath();
    pen.moveTo(cx + cos(a) * q, cy + sin(a) * q);
    pen.lineTo(x + cos(a) * r * 0.955, y + sin(a) * r * 0.955);
    pen.stroke();
  });
  cutting(0.012); ring(pen, x, y, r * 0.17);
  cutting(0.006, 0.8); ring(pen, x, y, r * 0.13);
}
// What is etched in the floor's glass: eight designs, four across and two down, white where it is cut.
function drawEtch(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const s = w / 4;
  for (let k = 0; k < 8; k += 1) {
    const [x, y] = [((k % 4) + 0.5) * s, (Math.floor(k / 4) + 0.5) * s];
    pen.save();
    pen.beginPath();
    pen.rect(x - s / 2, y - s / 2, s, s);
    pen.clip();
    pen.strokeStyle = 'rgba(255,255,255,0.9)';
    pen.fillStyle = 'rgba(255,255,255,0.8)';
    pen.lineWidth = s * 0.006;
    pen.strokeRect(x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88);
    pen.lineWidth = s * 0.003;
    pen.strokeRect(x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84);
    // Fans in the corners.
    for (const [cx, cy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (const r of [0.05, 0.085, 0.12]) { pen.beginPath(); pen.arc(x + cx * s * 0.42, y + cy * s * 0.42, r * s, 0, TAU); pen.globalAlpha = r === 0.085 ? 0.35 : 0.9; if (r === 0.085) pen.fill(); else pen.stroke(); pen.globalAlpha = 1; }
    }
    if (k % 2 === 0) {
      const g = pen.createRadialGradient(x, y, s * 0.12, x, y, s * 0.36);
      g.addColorStop(0, 'rgba(255,255,255,0.0)');
      g.addColorStop(1, 'rgba(255,255,255,0.20)');
      pen.fillStyle = g;
      disc(pen, x, y, s * 0.36);
      script(pen, x, y, s * 0.36, k * 3 + 2);
    } else {
      // A star rose: rays in two lengths, rings graduated round it.
      for (const [r, wide] of [[0.36, 0.008], [0.335, 0.003], [0.2, 0.004], [0.09, 0.006]]) { pen.lineWidth = s * wide; ring(pen, x, y, s * r); }
      for (let i = 0; i < 72; i += 1) { const a = (i / 72) * TAU; pen.lineWidth = s * 0.002; pen.beginPath(); pen.moveTo(x + cos(a) * s * 0.337, y + sin(a) * s * 0.337); pen.lineTo(x + cos(a) * s * (i % 6 ? 0.35 : 0.36), y + sin(a) * s * (i % 6 ? 0.35 : 0.36)); pen.stroke(); }
      const n = [16, 12, 24, 16][(k - 1) / 2];
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        const [r, b] = [i % 2 ? 0.2 : 0.32, i % 2 ? 0.03 : 0.045];
        for (const e of [-1, 1]) {
          pen.fillStyle = e > 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.25)';
          pen.beginPath();
          pen.moveTo(x + cos(a) * s * r, y + sin(a) * s * r);
          pen.lineTo(x + cos(a + (e * PI) / n) * s * 0.09, y + sin(a + (e * PI) / n) * s * 0.09);
          pen.lineTo(x + cos(a) * s * (0.09 - b * 0.5), y + sin(a) * s * (0.09 - b * 0.5));
          pen.fill();
        }
      }
      gallifreyan(pen, x, y, s * 0.075, 'rgba(255,255,255,0.9)', k);
    }
    pen.restore();
  }
}

///////////////
// Surfaces
///////////////

// Old metal: beaten uneven, dull and dark in its hollows, rubbed bright on its edges, a breath of
// verdigris where nothing touches it.
const WORN_OWN = 'uniform vec3 rubbed;\nuniform float green;\n';
const WORN = `
  float n1 = gCloud(vInWay * 3.3, 3);
  float n2 = gNoise(vInWay * 95.0);
  float n3 = gNoise(vInWay * vec3(310.0, 160.0, 310.0));
  // The finest of it only where the eye is near enough to see it.
  float close = smoothstep(0.0045, 0.0012, length(fwidth(vInWay)));
  n2 = mix(0.5, n2, close);
  n3 = mix(0.5, n3, close);
  shut = max(hollow, 0.0);
  float rub = max(-hollow, 0.0) * (0.55 + 0.45 * n1) * (0.8 + 0.2 * n2);
  tone *= 0.84 + 0.26 * n1 + 0.06 * (n2 - 0.5);
  tone = mix(tone, rubbed, rub * 0.55);
  rough = clamp(rough + 0.08 * (n2 - 0.5) + 0.30 * (n1 - 0.48) + 0.05 * (n3 - 0.5) - 0.14 * rub, 0.05, 1.0);
  tone = mix(tone, vec3(0.018, 0.013, 0.009), shut * 0.75);
  float patina = green * smoothstep(0.50, 0.85, n1 + 0.10 * (n2 - 0.5) + 0.30 * shut);
  tone = mix(tone, vec3(0.085, 0.24, 0.19), patina);
  metal *= 1.0 - 0.6 * shut - 0.8 * patina;
  rough = mix(rough, 0.75, max(shut * 0.7, patina));
  n = normalize(n + 0.06 * (vec3(gNoise(vInWay * 7.0), gNoise(vInWay * 7.0 + 9.0), gNoise(vInWay * 7.0 + 17.0)) - 0.5));
`;

// Where a point of the glass is on the iron's own drawing, and which ways along it lie.
const ON_GLASS = `
void gPlace(vec3 p, out int on, out vec2 q, out float bay, out vec3 du, out vec3 dv, out vec2 size) {
  size = vec2(1.0);
  dv = vec3(0.0, 1.0, 0.0);
  if (p.z > -17.02 && (abs(p.x) > 2.495 || p.y > 3.0 && p.z > -17.01 && length(vec2(p.x, p.y - 3.0)) > 2.4)) {
    float along = -2.0 - p.z;
    bay = floor(along / 3.0);
    on = p.y > 3.0 ? 2 : 1;
    q = vec2(mod(along, 3.0) - 1.5, on == 2 ? atan(p.y - 3.0, abs(p.x)) : p.y);
    du = vec3(0.0, 0.0, -1.0);
    if (on == 2) { dv = vec3(-sign(p.x) * sin(q.y), cos(q.y), 0.0); size.y = 2.5; }
    return;
  }
  float turn = atan(p.x, p.z + 20.0);
  bay = floor(turn / ${ROUND.step.toFixed(5)}) + 10.0;
  float in9 = mod(turn, ${ROUND.step.toFixed(5)}) - ${(ROUND.step / 2).toFixed(5)};
  du = vec3(cos(turn), 0.0, -sin(turn));
  if (p.y < 4.2) { on = 3; q = vec2(in9 * 2.5, p.y); return; }
  on = 4;
  q = vec2(in9, asin(clamp((p.y - 4.2) / 2.5, 0.0, 1.0)));
  dv = vec3(-sin(q.y) * sin(turn), cos(q.y), -sin(q.y) * cos(turn));
  size = vec2(2.5 * max(cos(q.y), 0.05), 2.5);
}
`;
const PANES = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  int on; vec2 q; float bay; vec3 du; vec3 dv; vec2 size;
  gPlace(vAt, on, q, bay, du, dv, size);
  float k = gIron(on, q);
  vec4 pane = gPane(on, q, bay);
  vec2 grad = vec2(gIron(on, q + vec2(0.004 / size.x, 0.0)) - k, gIron(on, q + vec2(0.0, 0.004 / size.y)) - k) / 0.004;
  vec3 tip = -(du * grad.x + dv * grad.y);
  // The bevel ground round every pane, and the least ripple in old glass.
  float bevel = smoothstep(0.034, 0.029, k) * step(0.0, k);
  float fine = length(fwidth(vAt)) * 0.7;                // a pixel here, so that nothing cut finer than one breaks up
  float line = smoothstep(0.0035 + fine, 0.0, abs(k - 0.032)) * min(1.0, 0.004 / fine);
  vec3 slow = vAt * vec3(1.7, 1.1, 1.7) + bay * 3.1;
  vec3 ripple = (vec3(gNoise(slow), gNoise(slow + 9.0), gNoise(slow + 19.0)) - 0.5) * 0.02 + (vec3(gNoise(vAt * 9.0), gNoise(vAt * 9.0 + 9.0), gNoise(vAt * 9.0 + 19.0)) - 0.5) * 0.004;
  vec3 to = normalize(way + ripple + tip * bevel * 0.17);
  vec3 seen = gOutside(vAt, to, gSpace(vAt, to));
  seen *= 1.0 + bevel * 0.35 * cos(vec3(0.0, 2.1, 4.2) + k * 190.0);
  float cut = pane.a;
  // Etched work: a wreath round each great window's rim.
  if ((on == 1 || on == 3) && q.y < 2.95) {
    vec2 c = vec2(q.x, q.y - 1.76);
    float r = length(c);
    float inner = on == 1 ? 0.64 : 0.47;
    float outer = on == 1 ? 0.93 : 0.70;
    if (r > inner && r < outer) {
      float a = atan(c.y, c.x);
      float m = (r - inner) / (outer - inner);
      float turn = mod(a, 0.523599) - 0.2618;
      vec2 at = vec2(turn * r, r - 0.5 * (inner + outer));
      float w = on == 1 ? 1.0 : 0.72;
      float dot2 = length(at) / w;
      // In each a round of clear glass in the frost, a smaller one either side, lines cut along its edges.
      float word = floor(a / 0.523599) + bay * 13.0 + sign(vAt.x) * 5.0;
      float clear = smoothstep(0.0045 + fine, 0.002, abs(dot2 - 0.082)) + 0.6 * smoothstep(0.003 + fine, 0.0012, abs(dot2 - 0.073));
      for (int i = 0; i < 3; i++) {
        float t = 6.2832 * gHash(word * 1.7 + float(i) * 3.3);
        float size2 = 0.012 + 0.024 * gHash(word * 2.9 + float(i) * 5.1);
        float away = length(at / w - vec2(cos(t), sin(t)) * (0.080 - size2 * (0.4 + 0.9 * gHash(word + float(i)))));
        clear += i == 2 && gHash(word * 0.7) < 0.5 ? smoothstep(size2 * 0.5, size2 * 0.5 - 0.002, away) : smoothstep(0.0032 + fine, 0.0014, abs(away - size2));
      }
      vec2 by = vec2(abs(at.x) - 0.125 * w, at.y);
      clear += smoothstep(0.012, 0.010, length(by) / w) + smoothstep(0.003 + fine, 0.0012, abs(length(by) / w - 0.019));
      clear += smoothstep(0.0028 + fine, 0.0012, abs(abs(m - 0.5) - 0.36) * 0.29 * w);
      cut = mix(0.56, 0.06, min(clear, 1.0));
    }
  }
  float sunny = max(dot(-n, sunWay), 0.0);
  vec3 toWorld = normalize(G_WORLD - vAt);
  vec3 milk = gFar(vAt, to, 0.35) * 0.8 + vec3(1.0, 0.86, 0.66) * 0.30 * sunny + vec3(1.0, 0.45, 0.18) * 0.16 * max(dot(-n, toWorld), 0.0) + G_FLAME * 0.035;
  // Coloured glass was poured, not drawn: streaks and seeds in it, thicker and thinner.
  float pour = gCloud(vec3(vAt.xz * 2.2, vAt.y * 5.0) + bay * 7.0 + 2.5 * gNoise(vAt * 3.0), 4);
  float hue = step(min(pane.g, pane.b), 0.72);
  milk *= mix(1.0, 0.30 + 1.45 * smoothstep(0.25, 0.75, pour), step(0.45, pane.a));
  seen = mix(seen, milk, cut) * mix(vec3(1.0), pow(pane.rgb, vec3(mix(1.0, 0.65 + 0.8 * pour, hue))), 1.0);
  // Breath and dust gathered along the iron, and what has run down from it.
  float dust = exp(-max(k, 0.0) / 0.022) * (0.25 + 0.75 * gNoise(vAt * 40.0));
  dust += 0.35 * smoothstep(0.62, 0.9, gNoise(vec3(vAt.xz * 26.0, vAt.y * 1.1))) * smoothstep(1.6, 0.6, q.y) * step(q.y, 2.95) * float(on == 1 || on == 3);
  seen += (vec3(0.05, 0.036, 0.026) + vec3(0.30, 0.20, 0.12) * 0.30 * sunny) * dust;
  float square = abs(dot(way, n));
  float shine = 0.055 + 0.75 * pow(1.0 - square, 4.0) + 0.16 * bevel;
  vec3 tilt = normalize(n + tip * bevel * 0.30 + ripple * 1.5);
  float blur = 0.015 + 0.5 * cut;
  vec3 back = vec3(shine * 1.5);
  seen = seen * (1.0 - 0.7 * shine) + vec3(0.9, 0.95, 1.0) * line * 0.05;
  // The leading and the thin bars, half round, drawn on the glass itself.
  if (k < 0.0) {
    float up2 = clamp((fine - k) / 0.011, 0.0, 1.0);
    vec3 off = -tip * (1.0 - up2) * 1.1;
    float n1 = gNoise(vAt * 5.0);
    vec3 gold = mix(vec3(0.40, 0.25, 0.10), vec3(0.20, 0.16, 0.11), smoothstep(0.35, 0.8, n1));
    tilt = normalize(n + off);
    blur = min(0.30 + 0.25 * n1 + 60.0 * fine, 1.0);
    seen = gGlow(vAt + n * 0.01, tilt, -way, gold * 0.10, gold, blur, 0.55 * (1.0 - up2), back);
  }
#ifdef G_PLAIN
  seen += gFar(vAt, reflect(way, tilt), 0.6) * back;
#else
  seen += gAround(vAt + n * 0.012, reflect(way, tilt), blur) * back;
#endif
  float shade = 1.0 - 0.55 * exp(-max(k, 0.0) / 0.010) * step(0.0, k);
  gl_FragColor = vec4(seen * shade, 1.0);
`;

// The ironwork that carries the floor, a hand's breadth and an arm's length under the glass.
const UNDER = `
uniform sampler2D tiles;
uniform sampler2D tilesHigh;
uniform sampler2D rose;
uniform sampler2D roseHigh;
uniform sampler2D etch;
float gBeams(vec3 p, int low) {
  vec2 c = vec2(p.x, p.z + 20.0);
  float r = length(c);
  if (p.z < -17.6) {
    float turn = mod(atan(c.x, c.y) + 0.349066, 0.698132) - 0.349066;
    float k = abs(turn) * r - (low == 1 ? 0.06 : 0.045);
    return min(k, min(abs(r - 1.05), abs(r - 1.92)) - 0.05);
  }
  float along = mod(-2.0 - p.z + 0.75, 1.5) - 0.75;
  float k = min(abs(abs(p.x) - 1.35) - 0.06, min(abs(p.x) - 0.05, abs(along) - 0.05));
  if (low == 1) {
    vec2 cell = vec2(abs(p.x) - 0.675, mod(-2.0 - p.z, 1.5) - 0.75);
    k = min(k, abs(abs(cell.x) * 1.11 - abs(cell.y)) * 0.67 - 0.022);
    k = min(k, length(cell) - 0.10);
  }
  return k;
}
vec3 gUnder(vec3 p, vec3 d) {
  vec3 seen = vec3(0.0);
  float down = max(-d.y, 0.02);
  vec3 a = p + d * (0.26 / down);
  vec3 b = p + d * (0.80 / down);
  float px = 0.003 + 0.0015 * length(p - vEye);
  float ka = gBeams(a, 0);
  float kb = gBeams(b, 1);
  vec3 bronze = vec3(0.20, 0.11, 0.055);
  float near = smoothstep(px, -px, ka);
  float far = smoothstep(px, -px, kb);
  if (near < 0.99) {
    if (far < 0.99) seen = gSpace(p, d);
    // Lit from below and to the right by the world, brighter on that edge of each flange.
    vec3 low = bronze * (0.25 + vec3(1.0, 0.5, 0.22) * (0.35 + 0.9 * smoothstep(-0.05, 0.0, kb))) * (0.6 + 0.6 * gNoise(b * 9.0));
    seen = mix(seen, low, far);
  }
  vec3 top = bronze * (0.20 + vec3(1.0, 0.62, 0.32) * (0.16 + 0.55 * smoothstep(-0.02, 0.0, ka))) * (0.6 + 0.6 * gNoise(a * 11.0));
  return mix(seen, top, near);
}
`;
const FLOOR = `
  vec3 p = vAt;
  vec3 e = normalize(vEye - p);
  float a = abs(p.x);
  vec2 c = vec2(p.x, p.z + 20.0);
  float r = length(c);
  vec2 px = dFdx(p.xz);
  vec2 py = dFdy(p.xz);
  vec4 T;
  vec3 N;
  float brassy = 0.0;
  float iron = 0.0;
  float etched = 0.0;
  float edge = 9.0;
  vec2 lean = vec2(0.0);
  float shut = 0.0;
  if (p.z < -17.0 && r < 2.5) {
    float turn = atan(c.x, c.y);
    vec2 uv = vec2(fract(turn / 0.698132), (r - 0.85) / 1.65);
    vec2 gx = vec2((c.y * px.x - c.x * px.y) / (r * r) / 0.698132, dot(c, px) / r / 1.65);
    vec2 gy = vec2((c.y * py.x - c.x * py.y) / (r * r) / 0.698132, dot(c, py) / r / 1.65);
    T = textureGrad(rose, uv, gx, gy);
    N = textureGrad(roseHigh, uv, gx, gy).xyz * 2.0 - 1.0;
    vec2 round2 = vec2(c.y, -c.x) / r;
    vec2 flat2 = round2 * N.x + c / r * N.y;
    N = vec3(flat2.x, max(N.z, 0.2), flat2.y);
    brassy = step(0.42, abs(T.r - 0.0)) * 0.0;
    brassy = max(max(smoothstep(0.02, 0.01, abs(r - 1.045)), smoothstep(0.02, 0.01, abs(r - 1.935))), max(smoothstep(0.018, 0.01, abs(r - 2.212)), smoothstep(0.018, 0.01, abs(r - 2.337))));
    iron = step(2.35, r);
    float petal = fract(turn / 0.349066) - 0.5;
    edge = min((0.5 - abs(petal)) * 0.349066 * r - 0.014, r - 1.06);
    if (r > 1.62) edge = min(edge, (1.0 - length(vec2(petal * 2.0, (r - 1.62) / 0.3))) * 0.17 - 0.01);
    brassy = max(brassy, step(edge, 0.0) * step(r, 1.62) * step(1.06, r));
    // Etched: a rib down each petal and veins from it.
    float vein = abs(fract(r * 7.0 + abs(petal) * 3.0) - 0.5);
    etched = 0.35 * smoothstep(0.08, 0.02, vein) + 0.9 * smoothstep(0.012, 0.004, abs(petal) * r * 0.35) + 0.7 * smoothstep(0.006, 0.002, abs(edge - 0.045));
    etched *= step(0.0, edge) * smoothstep(1.08, 1.3, r);
    lean = c / r * sign(edge - 0.1);
    shut = max(shut, 0.75 * exp(-(r - 0.86) / 0.10) + 0.7 * exp(-(2.5 - r) / 0.10));
  } else {
    bool in1 = p.z > -17.0 && p.z < -2.0;
    vec2 at = in1 ? vec2(a / 2.5, fract((-2.0 - p.z) / 3.0)) : vec2((1.4475 + mod(p.x + 10.375, 0.415)) / 2.5, fract((-2.0 - p.z) / 3.0));
    vec2 size = vec2(1.0 / 2.5, -1.0 / 3.0);
    T = textureGrad(tiles, at, px * size, py * size);
    N = textureGrad(tilesHigh, at, px * size, py * size).xyz * 2.0 - 1.0;
    N = vec3(N.x * (in1 ? sign(p.x) : 1.0), max(N.z, 0.2), -N.y);
    if (in1) {
      brassy = max(step(a, 0.028), max(step(1.33, a) * step(a, 1.375), step(1.935, a) * step(a, 1.972)));
      iron = step(1.972, a);
      vec2 cell = vec2(a - 0.68, mod(-2.0 - p.z, 1.5) - 0.75);
      float number = floor((-2.0 - p.z) / 1.5);
      edge = min(0.65 - abs(cell.x), 0.722 - abs(cell.y));
      if (a < 1.35 && edge < 0.0) brassy = 1.0;
      if (edge > 0.0) {
        float which = mod(number * 3.0 + (p.x > 0.0 ? 4.0 : 0.0) + floor(number / 3.0), 8.0);
        vec2 uv = (vec2(mod(which, 4.0), floor(which / 4.0)) + 0.5 + cell / vec2(1.40, 1.50) * (0.94)) * vec2(0.25, 0.5);
        etched = textureGrad(etch, uv, px * 0.17, py * 0.31).r;
        lean = abs(cell.x) / 0.65 > abs(cell.y) / 0.722 ? vec2(sign(cell.x) * sign(p.x), 0.0) : vec2(0.0, -sign(cell.y));
      }
      // Dark under the foot of the wall, of the pedestals, of the bulkheads.
      float foot = exp(-max(2.44 - a, 0.0) / 0.09);
      vec2 col = vec2(max(2.18 - a, 0.0), max(abs(mod(-2.0 - p.z + 1.5, 3.0) - 1.5) - 0.20, 0.0));
      shut = max(shut, max(0.7 * foot, 0.8 * exp(-length(col) / 0.09)));
      shut = max(shut, 0.6 * exp(-(p.z + 17.0) / 0.10) * step(1.5, a));
      shut = max(shut, 0.6 * exp(-(-2.0 - p.z) / 0.10) * step(1.1, a));
    } else {
      float wide = p.z > -2.0 ? 1.1 : 1.55;
      shut = 0.8 * exp(-max(wide - a, 0.0) / 0.10);
      float bar = p.z < -17.0 ? min(abs(p.z + 17.05), 9.0) : min(abs(p.z + 1.95), 9.0);
      if (bar < 0.05 || a > wide - 0.12) { brassy = 1.0; T = vec4(0.36, 0.20, 0.075, 1.0); }
    }
  }
  float solid = T.a;
  vec3 paint = T.rgb / max(solid, 0.01);
  // Trodden dull down the middle, polished at the sides; grit in the joints.
  float n1 = gNoise(p * 3.1);
  float n2 = gNoise(p * 31.0);
  float worn = 0.5 + 0.5 * n1;
  float glassy = 1.0 - solid;
  float bevel = glassy * smoothstep(0.030, 0.022, edge) * step(0.0, edge);
  vec3 n = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.75 * solid) + vec3(lean.x, 0.0, lean.y) * bevel * 0.35 + 0.012 * (vec3(gNoise(p * 5.0), 0.5, gNoise(p * 5.0 + 7.0)) - 0.5));
  float rough = mix(0.16 + 0.20 * worn + 0.16 * n2, 0.42 + 0.2 * n2, iron);
  rough = mix(rough, 0.24 + 0.2 * n2, brassy);
  rough = mix(rough, 0.05 + 0.10 * smoothstep(0.35, 0.8, gCloud(p * 5.0, 4)) + 0.45 * etched, glassy);
  float metal = max(brassy, iron * 0.7) * solid;
  paint *= 0.8 + 0.3 * n1;
  vec3 body = mix(paint * (1.0 - 0.8 * metal), vec3(0.34, 0.40, 0.41) * etched + vec3(0.024, 0.026, 0.026) * (0.5 + 1.1 * smoothstep(0.35, 0.8, gCloud(p * 4.0 + 3.0, 5))), glassy);
  vec3 sheen = mix(vec3(0.05), paint, metal);
  sheen = mix(sheen, vec3(0.055 + 0.10 * bevel), glassy);
  vec3 got = gLit(p, n, e, body, sheen, rough, shut);
  if (glassy > 0.01) {
    vec3 way = refract(-e, normalize(vec3(0.0, 1.0, 0.0) + vec3(lean.x, 0.0, lean.y) * bevel * 0.4 + 0.02 * (vec3(gNoise(p * 4.0 + 3.0), 0.5, gNoise(p * 4.0 + 13.0)) - 0.5)), 0.80);
    vec3 below = gUnder(p, way) * vec3(0.80, 0.95, 0.93);
    float graze = pow(1.0 - max(e.y, 0.0), 5.0);
    got += below * glassy * (1.0 - 0.6 * etched) * (1.0 - graze) * (1.0 - 0.4 * shut);
  }
  gl_FragColor = vec4(got, 1.0);
`;

// Cut glass: each facet flat, what is behind it bent through it and split a little into its colours.
const CUT = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  vec3 whole = floor(n * 9.0 + 0.5);
  if (dot(n, way) > 0.0) n = -n;
  float square = max(-dot(n, way), 0.0);
  vec3 seen;
#ifdef G_PLAIN
  seen = gFar(vAt, refract(way, n, 0.66), 0.1) + vec3(0.06, 0.09, 0.09);
#else
  // Through this face, and off one behind it.
  vec3 far = normalize(vec3(gHash(dot(whole, vec3(3.0, 7.0, 13.0))), gHash(dot(whole, vec3(11.0, 5.0, 3.0))), gHash(dot(whole, vec3(5.0, 17.0, 7.0)))) - 0.5);
  if (dot(far, way) > 0.0) far = -far;
  seen = vec3(0.0);
  for (int i = 0; i < most - 6; i++) {
    vec3 d = i == 0 ? reflect(refract(way, n, 0.62), far) : i == 1 ? reflect(refract(way, n, 0.68), far) : i == 2 ? refract(way, n, 0.66) : reflect(way, n);
    vec3 much = i == 0 ? vec3(0.95, 0.45, 0.0) : i == 1 ? vec3(0.0, 0.45, 0.95) : vec3(i == 2 ? 0.40 : 0.08 + 0.92 * pow(1.0 - square, 5.0));
    vec3 got = gAround(vAt, d, 0.02);
    seen += got * much * (i == 3 ? 1.0 : 0.35 + 1.4 * smoothstep(0.02, 0.5, dot(got, vec3(0.33))));
  }
#endif
  vec3 off = vAt - vec3(0.0, 0.33, -20.0);
  if (vAt.z < -17.0) seen += vec3(0.30, 0.95, 0.82) * 0.34 * exp(-dot(off, off) * 0.45) * pow(max(0.5 - 0.5 * n.y, 0.0), 2.0);
  // Fire: a facet that throws a lamp straight at the eye, in one of the lamp's colours.
  vec3 fire = reflect(way, n) + 0.35 * whole / 7.0;
  float lit = pow(max(sin(fire.x * 23.0 + whole.y) * sin(fire.y * 19.0 + whole.x) * sin(fire.z * 21.0 + whole.z), 0.0), 14.0);
  seen += lit * 2.6 * (0.6 + 0.6 * cos(vec3(0.0, 2.1, 4.2) + dot(whole, vec3(1.7, 2.3, 3.1))));
  float day = pow(max(dot(reflect(way, n), sunWay), 0.0), 90.0);
  seen += gSun(vAt) * day * 5.0 + vec3(0.02, 0.026, 0.028);
  gl_FragColor = vec4(seen, 1.0);
`;
// The pool in the basin, lit from under: rings running out from where the water falls into it.
const POOL = `
  vec3 way = normalize(vAt - vEye);
  vec2 c = vec2(vAt.x, vAt.z + 20.0);
  float r = length(c);
  float a = atan(c.x, c.y);
  vec2 out2 = c / max(r, 0.01);
  float run = sin(abs(r - 0.56) * 62.0 - time * 7.0 + 1.5 * gNoise(vec3(c * 6.0, time))) * exp(-abs(r - 0.56) * 5.0);
  vec2 lean = out2 * run * 0.10 + (vec2(gNoise(vec3(c * 14.0, time * 1.4)), gNoise(vec3(c * 14.0 + 7.0, time * 1.4))) - 0.5) * 0.16;
  float foam = smoothstep(0.07, 0.0, abs(r - 0.56) - 0.02 * gNoise(vec3(a * 9.0, time * 3.0, 1.0))) * smoothstep(0.42, 0.75, gCloud(vec3(c * 34.0, time * 4.0), 3));
  vec3 n = normalize(vec3(lean.x, 1.0, lean.y));
  vec3 d = refract(way, n, 0.75);
  vec2 bed = c + d.xz / max(-d.y, 0.1) * 0.24;
  float br = length(bed);
  float ba = atan(bed.x, bed.y);
  vec2 cell = vec2(fract(ba * 9.5493 * floor(br * 14.0 + 1.0) / 7.0), fract(br * 14.0));
  float joint = smoothstep(0.02, 0.10, min(min(cell.x, 1.0 - cell.x), min(cell.y, 1.0 - cell.y)));
  float pick = gHash(floor(br * 14.0) * 7.0 + floor(ba * 9.5493 * floor(br * 14.0 + 1.0) / 7.0));
  vec3 tile = mix(vec3(0.02, 0.20, 0.22), vec3(0.05, 0.42, 0.38), pick) + step(0.93, pick) * vec3(0.55, 0.36, 0.08);
  float net = 1.0 - abs(gCloud(vec3(bed * 7.0, time * 0.8), 3) * 2.0 - 1.0);
  net *= 1.0 - abs(gCloud(vec3(bed.yx * 9.0, time * 0.9 + 4.0), 3) * 2.0 - 1.0);
  net *= net;
  vec3 seen = tile * joint * (0.16 + 2.4 * net * net * net) * vec3(0.7, 1.0, 0.95) * (0.6 + 0.8 * smoothstep(0.75, 0.2, br));
  float graze = 0.03 + 0.97 * pow(1.0 - max(-dot(way, n), 0.0), 5.0);
  seen = seen * (1.0 - graze) + gAround(vAt, reflect(way, n), 0.03) * graze + foam * vec3(0.45, 0.6, 0.58);
  gl_FragColor = vec4(seen, 1.0);
`;
// Falling water: a skin of glass drawn out in strands.
const FALL = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  if (dot(n, way) > 0.0) n = -n;
  float a = vUvG.x * 6.2831853;
  float fall = vUvG.y;
  float speed = time * 2.6;
  vec3 at = vec3(cos(a) * 5.0, sin(a) * 5.0, 0.0);
  float strand = gNoise(at * 3.2 + vec3(0.0, 0.0, fall * 1.4 - speed * 0.5)) * 0.55 + gNoise(at * 8.0 + vec3(0.0, 0.0, fall * 5.0 - speed * 2.0)) * 0.45;
  float bead = gNoise(at * 13.0 + vec3(0.0, 0.0, fall * 26.0 - speed * 8.0));
  float thick = smoothstep(0.46 + 0.16 * fall, 0.78, strand) + 0.7 * smoothstep(0.72, 0.9, bead) * (0.3 + fall);
  n = normalize(n + vec3(strand - 0.5, 0.0, bead - 0.5) * 0.9);
  float graze = pow(1.0 - max(-dot(way, n), 0.0), 3.0);
  vec3 seen = vec3(0.30, 0.62, 0.58) * 0.16 + gSun(vAt) * 0.35;
  for (int i = 0; i < most - 8; i++) seen += gAround(vAt, i == 0 ? refract(way, n, 0.8) : reflect(way, n), 0.08) * (i == 0 ? 0.7 : 0.08 + 0.9 * graze);
  gl_FragColor = vec4(seen, clamp(thick * 0.55 + 0.05 + 0.28 * graze, 0.0, 0.8));
`;
// A lamp's frosted globe, white at its heart and amber at its rim, a clear star cut in it here and there.
const GLOBE = `
  vec3 way = normalize(vAt - vEye);
  float square = abs(dot(way, normalize(vOut)));
  vec3 seen = mix(vec3(0.95, 0.34, 0.08), vec3(1.7, 1.22, 0.70), smoothstep(0.05, 0.9, square)) * burn * 0.85;
  seen *= 0.90 + 0.10 * gNoise(vAt * 60.0);
  gl_FragColor = vec4(seen, 1.0);
`;
// The ship's round amber lights: glass pressed in rings.
const LENS = `
  vec2 c = vUvG * 2.0 - 1.0;
  float r = length(c);
  float rings = 0.80 + 0.20 * cos(r * 30.0);
  vec3 way = normalize(vEye - vAt);
  float slip = 0.10 * dot(way, normalize(vec3(c.x, c.y, 0.3)));
  vec3 seen = mix(vec3(1.25, 0.74, 0.27), vec3(0.42, 0.12, 0.018), smoothstep(0.0, 0.9, r + slip)) * rings * (0.92 + 0.08 * sin(time * 0.9 + vAt.x * 2.0 + vAt.y));
  // Its rolled brass rim, lit by the lens inside it.
  float rim = smoothstep(0.84, 0.87, r);
  float roll = (r - 0.93) / 0.07;
  vec3 brass = vec3(0.60, 0.36, 0.13) * (0.15 + 0.9 * max(-roll, 0.0) + 0.5 * pow(max(1.0 - abs(roll + c.y * 0.4), 0.0), 4.0));
  seen = mix(seen * smoothstep(0.87, 0.80, r), brass, rim);
  gl_FragColor = vec4(seen * 0.95, 1.0);
`;

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, c, plain } = ctx;
  const way = glasslight(ctx);
  const worn = (rubbed, green) => ({ own: WORN_OWN, wear: WORN, uniforms: { rubbed: { value: new THREE.Color().setRGB(...rubbed) }, green: { value: green } } });
  const metal = (color, rough, much, rubbed, green) => way.lit(std(color, { rough, metal: much, flat: false }), worn(rubbed, green));
  const brass = metal('#E2A95C', 0.17, 0.96, [1.0, 0.76, 0.42], 0);
  const gilt = metal('#B58348', 0.30, 0.9, [0.95, 0.68, 0.38], 0.10);
  const bronze = metal('#4C3826', 0.38, 0.8, [0.66, 0.43, 0.22], 0.45);
  const satin = metal('#D49B52', 0.46, 0.92, [0.95, 0.70, 0.38], 0);   // a rail, dulled and polished by hands
  const pile = heap(room);
  const put = (...a) => pile.put(...a);
  const far = (n, low) => (plain ? low : n);

  // The bronze the ends are plated with, and the cast panels under the windows.
  const plated = (draw, w, h, across, up, color, strength) => {
    const material = std('#FFFFFF', { rough: 0.56, metal: 0.72, flat: false });
    material.map = wrapped(canvasTex(w, h, (pen, a, b) => draw(pen, a, b, 'colour')), across, up);
    material.normalMap = wrapped(reliefOf(w * 0.75, h * 0.75, (pen, a, b) => draw(pen, a, b, 'height'), strength), across, up);
    material.color.set(color);
    // Its uv are metres, no hollows: the drawing has its own.
    return way.lit(material, worn([0.8, 0.5, 0.24], 0.3));
  };
  const plates = plated(drawPlates, far(1024, 512), far(1024, 512), 2, 2, '#FFFFFF', 2.4);
  const dado = plated(drawDado, far(1536, 768), far(256, 128), 2.62, 0.44, '#FFFFFF', 3);

  ///////////////
  // The glass
  ///////////////
  const glass = way.seen(PANES, { space: true, head: ON_GLASS });
  const panes = heap(room);
  const long = WAY.from - WAY.to;
  const mid = (WAY.from + WAY.to) / 2;
  // The passage's sides and vault, one sheet over; the drum's bays and the dome.
  const over = [[WAY.half, 0.5], [WAY.half, WAY.spring], ...steps(0, PI, far(48, 32)).slice(1, -1).map((a) => [WAY.half * cos(a), WAY.spring + WAY.half * sin(a)]), [-WAY.half, WAY.spring], [-WAY.half, 0.5]];
  panes.put(glass, sheet(over.map(([x, y]) => {
    const l = y > WAY.spring ? Math.hypot(x, y - WAY.spring) : 1;
    return { at: [x, y, WAY.from], to: [x, y, WAY.to], out: y > WAY.spring ? [-x / l, -(y - WAY.spring) / l, 0] : [-Math.sign(x), 0, 0] };
  })), [0, 0, 0]);
  panes.put(glass, sheet(steps(ROUND.step, TAU - ROUND.step, far(56, 40)).map((a) => ({ at: [ROUND.r * sin(a), 0.5, ROUND.at + ROUND.r * cos(a)], to: [ROUND.r * sin(a), ROUND.drum, ROUND.at + ROUND.r * cos(a)], out: [-sin(a), 0, -cos(a)] }))), [0, 0, 0]);
  const dome = new THREE.SphereGeometry(ROUND.r, far(40, 32), far(10, 8), 0, TAU, 0, PI / 2);
  dome.scale(1, 1, 1);
  for (const v of [dome.attributes.normal]) for (let i = 0; i < v.array.length; i += 1) v.array[i] *= -1;
  dome.index.array.reverse();
  panes.put(glass, dome, [0, ROUND.drum, ROUND.at]);
  panes.done();
  const last = room.children.at(-1);
  last.renderOrder = 1;                                // after the iron before it, so little of it is worked out unseen

  ///////////////
  // The passage's iron
  ///////////////
  // One window is made, and set again down the passage, or round the drum.
  const once = (make) => { const parts = []; make((...part) => parts.push(part)); return parts; };
  const stays = (add, on) => (a, b, section) => add(gilt, laid(on, [a, b], section));
  for (const s of [-1, 1]) {
    const window = once((add) => {
      const on = sideOf(s, 0);
      const M = WINDOW.mid;
      const stay = stays(add, on);
      add(brass, laid(on, round(0, M, WINDOW.r, far(72, 28)), RIM, true));
      for (const q of [-1, 1]) {
        stay([q * WINDOW.mullion, DADO], [q * WINDOW.mullion, HEAD], BAR(0.024, 0.045));
        stay([q * (WINDOW.r + 0.04), M], [q * WINDOW.mullion, M], CAME(0.016, 0.022));
        stay([0, M + q * (WINDOW.r + 0.04)], [0, q > 0 ? HEAD : DADO], CAME(0.016, 0.022));
      }
    });
    for (let k = 0; k < WAY.bays; k += 1) {
      for (const [material, geometry] of window) put(material, geometry, [0, 0, -k * WAY.bay]);
      put(dado, paper(2.62, 0.44), [s * (WAY.half - 0.018), 0.32, bayAt(k)], [0, (-s * PI) / 2, 0]);   // the panel under it
    }
  }
  // The long mouldings: along the foot, under the glass, over the windows' heads, the vault's purlins and its ridge.
  for (const s of [-1, 1]) {
    const run = (section, material) => put(material, cast(section, [WAY.from, WAY.to].map((z) => ({ at: [s * WAY.half, 0, z], out: [-s, 0, 0], side: [0, 1, 0] }))), [0, 0, 0]);
    run(SKIRT, bronze);
    run(SILL, brass);
    run(CORNICE, gilt);
    for (const a of PURLINS) put(gilt, cast(BAR(0.032, 0.06), [WAY.from, WAY.to].map((z) => ({ at: [s * WAY.half * cos(a), WAY.spring + WAY.half * sin(a), z], out: [-s * cos(a), -sin(a), 0], side: [s * -sin(a), cos(a), 0] }))), [0, 0, 0]);
    // The handrail, on brackets from the columns.
    put(satin, bare(new THREE.CylinderGeometry(0.026, 0.026, long - 0.36, far(12, 8), 1)).rotateX(PI / 2), [s * 2.2, 1.02, mid]);
  }
  put(gilt, cast(both([[0, -0.07], [0.05, -0.07], [0.075, -0.05], [0.075, -0.025], [0.12, -0.015]]), [WAY.from, WAY.to].map((z) => ({ at: [0, WAY.spring + WAY.half, z], out: [0, -1, 0], side: [1, 0, 0] }))), [0, 0, 0]);

  // Columns: a panelled pedestal, a shaft with a ring at its waist, a leafed capital, the block of
  // the cornice that breaks forward over it.
  const pedestal = cast([[0.03, 0], [0.03, 0.078], [0, 0.112], [0, 0.51], [0.04, 0.57], [0.045, 0.625], [-0.06, 0.645]], fronted(0.27, 0.32));
  const shaft = turned([[0.098, 0.64], [0.104, 0.665], [0.08, 0.695], [0.086, 0.72], [0.06, 0.77], [0.058, 1.36], [0.078, 1.385], [0.074, 1.415], [0.054, 1.435], [0.05, 2.41], [0.065, 2.43], [0.052, 2.455], [0.066, 2.6], [0.13, 2.775]], far(10, 7), -2.1, 4.2);
  const abacus = cast([[-0.02, 2.765], [0.012, 2.79], [0, 2.83], [0, 2.9], [0.03, 2.95], [0.06, 3.02], [0.06, 3.06], [-0.1, 3.1]], fronted(0.27, 0.28));
  // An acanthus leaf, its tip curling out over the bell.
  const leaf = (r0, y0, tall, wide) => {
    const rows = 4;
    const at = [];
    for (let j = 0; j <= rows; j += 1) {
      const v = j / rows;
      const out = r0 + 0.012 + 0.07 * v ** 2.4 + (v > 0.8 ? 0.012 : 0);
      const y = y0 + tall * (v - 0.22 * Math.max(0, v - 0.72) / 0.28);
      const w = wide * (0.55 + 0.6 * sin(v * PI * 0.8)) * (1 - 0.75 * v ** 4) * (j % 2 ? 1 : 0.82);
      at.push({ at: [0, y, out], out: [0, 0, 1], side: [1, 0, 0], w });
    }
    const [position, normal, uv] = [[], [], []];
    for (let j = 0; j < rows; j += 1) for (const e of [-1, 1]) {
      const [p, q] = [at[j], at[j + 1]];
      const point = (s, k) => [k * e * s.w, s.at[1], s.at[2] - k * 0.018];
      const quad = [point(p, 0), point(p, 1), point(q, 1), point(p, 0), point(q, 1), point(q, 0)];
      const l = Math.hypot(q.at[2] - p.at[2], q.at[1] - p.at[1]);
      const n = [e * 0.35, -(q.at[2] - p.at[2]) / l * 0.9, (q.at[1] - p.at[1]) / l * 0.9];
      for (const i of e > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) { position.push(...quad[i]); normal.push(...n); uv.push(i === 0 || i === 3 || i === 5 ? 0.35 : -0.6, 0); }
    }
    return made(new Float32Array(position), new Float32Array(normal), new Float32Array(uv));
  };
  const frond = leaf(0.052, 2.45, 0.2, 0.034);
  const high = leaf(0.066, 2.55, 0.21, 0.04);
  for (let k = 0; k <= WAY.bays; k += 1) for (const s of [-1, 1]) {
    const x = s * (WAY.half - 0.155);
    const z = ribAt(k) + (k === 0 ? -0.19 : k === WAY.bays ? 0.19 : 0);
    put(bronze, pedestal, [x, 0, z], [0, s > 0 ? PI : 0, 0]);
    put(bronze, shaft, [x, 0, z], [0, (-s * PI) / 2, 0]);
    put(gilt, abacus, [x, 0, z], [0, s > 0 ? PI : 0, 0]);
    put(gilt, cast(PLATE, [0.63, 2.9].map((y) => ({ at: [s * WAY.half, y, ribAt(k)], out: [-s, 0, 0], side: [0, 0, 1] }))), [0, 0, 0]);
    if (!plain) for (const a of [-1.1, 0, 1.1]) put(gilt, frond, [x, 0, z], [0, (-s * PI) / 2 + a, 0]);
    if (!plain) for (const a of [-0.55, 0.55]) put(gilt, high, [x, 0, z], [0, (-s * PI) / 2 + a, 0]);
    // The rail's bracket.
    put(brass, tube([[s * 2.3, 0.9, z], [s * 2.24, 0.92, z], [s * 2.2, 0.965, z], [s * 2.2, 1.02, z]], 0.012, 5, 3), [0, 0, 0]);
  }

  // The ribs over the vault; under four of them a hoop and a lace of rings between.
  const overLine = (r, n, from = 0) => steps(from, PI - from, n).map((a) => ({ at: [r * cos(a), WAY.spring + r * sin(a), 0], out: [-cos(a), -sin(a), 0], side: [0, 0, 1] }));
  const rib = cast(RIB, overLine(WAY.half, far(25, 20)));
  // The hoop, its rings and knots, and the scroll its ends come down in on the columns' heads.
  const lace = once((add) => {
    const r = WAY.half - 0.5;
    const from = 0.2;
    add(brass, tube(steps(from, PI - from, 24).map((a) => [r * cos(a), WAY.spring + r * sin(a), 0]), 0.017, far(32, 20), 3));
    const n = 11;
    const mr = WAY.half - 0.335;
    const link = hoop(0.15, 0.014, far(15, 12), 3);
    const knot = bare(new THREE.OctahedronGeometry(0.036));
    for (let i = 0; i < n; i += 1) {
      const a = from + 0.09 + (i / (n - 1)) * (PI - 2 * from - 0.18);
      add(brass, link, [mr * cos(a), WAY.spring + mr * sin(a)]);
      const b = a + (PI - 2 * from - 0.18) / (n - 1) / 2;
      if (i + 1 < n && !plain) add(gilt, knot, [(WAY.half - 0.455) * cos(b), WAY.spring + (WAY.half - 0.455) * sin(b)]);
    }
    for (const s of [-1, 1]) {
      const curl = steps(0, 1, 14).map((t) => { const a = t * TAU * 1.3; const q = 0.10 * (1 - t * 0.72); return [s * (r * cos(from) - 0.055 + q * cos(a) * 0.9), WAY.spring + r * sin(from) - 0.03 - q * sin(a) - 0.02, 0]; });
      add(brass, tube([[s * r * cos(from), WAY.spring + r * sin(from), 0], ...curl.slice(1)], 0.0135, far(14, 12), 3));
      add(brass, tube([[s * 2.24, WAY.spring + 0.12, 0], [s * 2.12, WAY.spring + 0.16, 0], [s * r * cos(from), WAY.spring + r * sin(from), 0]], 0.0135, 4, 3));
    }
  });
  for (let k = 0; k <= WAY.bays; k += 1) {
    put(bronze, rib, [0, 0, ribAt(k)]);
    if (k && k < WAY.bays) for (const [material, geometry, [x, y] = [0, 0]] of lace) put(material, geometry, [x, y, ribAt(k)]);
  }

  ///////////////
  // The ends, and the way in
  ///////////////
  const pressed = way.seen(LENS);
  const bezel = cast([[0.25, 0], [0.235, 0.036], [0.185, 0.044], [0.155, 0.012]], Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return { at: [0, 0, 0], out: [sin(a), cos(a), 0], side: [0, 0, 1] }; }), { closed: true });
  const lens = new THREE.CircleGeometry(0.168, far(24, 14));
  const roundel = (x, y, z, turn, size = 1) => {
    const m = [size, size, size];
    put(bronze, bezel, [x, y, z], [0, turn, 0], m);
    const off = 0.024 * size;
    put(pressed, lens, [x + sin(turn) * off, y, z + cos(turn) * off], [0, turn, 0], m);
  };
  const end = (half, spring, z, look) => {
    const shape = new THREE.Shape();
    shape.moveTo(-WAY.half, 0).lineTo(WAY.half, 0);
    for (const a of steps(0, PI, 40)) shape.lineTo(WAY.half * cos(a), WAY.spring + WAY.half * sin(a));
    shape.lineTo(-WAY.half, 0);
    shape.holes.push(new THREE.Path([[-half, 0.0], ...steps(PI, 0, 28).map((a) => [half * cos(a), spring + half * sin(a)]), [half, 0.0]].map(([x, y]) => new THREE.Vector2(x, y))));
    const face = new THREE.ShapeGeometry(shape, 1);
    put(plates, look < 0 ? face.rotateY(PI) : face, [0, 0, z]);
    put(brass, archivolt(half, spring, ARCHIVOLT, far(26, 18), look, () => z), [0, 0, 0]);
    // A moulding where the wall meets the vault's last rib, and along its foot.
    for (const s of [-1, 1]) {
      const [x0, x1] = [half + 0.2, WAY.half - 0.3];
      for (const [section, material] of [[SKIRT, bronze], [SILL, brass]]) put(material, cast(section, [x0, x1].map((x) => ({ at: [s * x, 0, z], out: [0, 0, look], side: [0, 1, 0] }))), [0, 0, 0]);
    }
  };
  end(PORTAL.half, PORTAL.spring, WAY.from, -1);
  end(NECK.half, NECK.spring, WAY.to, 1);
  for (const s of [-1, 1]) {
    for (const [x, y] of [[1.62, 1.0], [1.98, 1.55], [1.62, 2.1], [1.98, 2.65], [1.58, 3.2], [1.5, 3.86], [0.92, 3.5], [0.88, 4.3]]) roundel(s * x, y, WAY.from, PI);
    for (const [x, y] of [[2.02, 1.0], [2.02, 1.55], [2.02, 2.1], [2.02, 2.65], [1.95, 3.3], [1.6, 3.9], [1.05, 4.4]]) roundel(s * x, y, WAY.to, 0, 0.94);
  }
  // A great seal over each: a disc of old writing in a rolled brass rim.
  const seal = (what) => (pen, w, h) => {
    const tall = what === 'height';
    pen.fillStyle = tall ? grey(0.5) : '#B07C3A';
    pen.fillRect(0, 0, w, h);
    gallifreyan(pen, w / 2, h / 2, w * 0.42, tall ? grey(0.02) : '#2A180A', 7);
    gallifreyan(pen, w / 2, h / 2, w * 0.085, tall ? grey(0.02) : '#2A180A', 2);
    for (let i = 0; i < 60; i += 1) { pen.fillStyle = tall ? grey(0.9) : '#D8A860'; disc(pen, w / 2 + cos((i / 60) * TAU) * w * 0.465, h / 2 + sin((i / 60) * TAU) * w * 0.465, w * 0.008); }
  };
  const engraved = std('#FFFFFF', { rough: 0.3, metal: 0.9, flat: false });
  engraved.map = canvasTex(far(512, 256), far(512, 256), seal('colour'));
  engraved.normalMap = reliefOf(far(512, 256), far(512, 256), seal('height'), 3);
  const writing = way.lit(engraved, worn([1.0, 0.72, 0.38], 0.12));
  for (const [z, look, y] of [[WAY.from, -1, 4.86], [WAY.to, 1, 5.05]]) {
    const r = y > 5 ? 0.3 : 0.42;
    put(writing, new THREE.CircleGeometry(r, 36), [0, y, z + look * 0.03], [0, look < 0 ? PI : 0, 0]);
    put(brass, hoop(r + 0.015, 0.028, 32, 3), [0, y, z + look * 0.02]);
  }
  // The passage in from the door: bronze, a round head, two hoops of brass and a low light either side.
  const vaulted = (half, spring, from, to, n) => sheet([[half, 0], [half, spring], ...steps(0, PI, n).slice(1, -1).map((a) => [half * cos(a), spring + half * sin(a)]), [-half, spring], [-half, 0]].map(([x, y]) => {
    const l = y > spring ? half : 1;
    return { at: [x, y, typeof from === 'function' ? from(x) : from], to: [x, y, typeof to === 'function' ? to(x) : to], out: y > spring ? [-x / l, -(y - spring) / l, 0] : [-Math.sign(x), 0, 0] };
  }));
  put(plates, vaulted(PORTAL.half, PORTAL.spring, 0, WAY.from, far(20, 12)), [0, 0, 0]);
  for (const z of [-0.06, -1.94]) put(gilt, cast(BAR(0.05, 0.05), archOf(PORTAL.half, PORTAL.spring, far(20, 14)).map(([x, y], i, all) => { const a = Math.max(0, Math.min(PI, ((i - 2) / (all.length - 5)) * PI)); return { at: [x, y, z], out: [-cos(a), -sin(a), 0], side: [0, 0, 1] }; })), [0, 0, 0]);
  for (const s of [-1, 1]) {
    roundel(s * PORTAL.half, 1.72, -1.98 + 0.45, (-s * PI) / 2, 0.8);
    roundel(s * PORTAL.half, 0.95, -1.98 + 0.45, (-s * PI) / 2, 0.8);
  }
  // Behind the door's own round head, the wall it is hung in.
  const jamb = new THREE.Shape();
  jamb.moveTo(-PORTAL.half, 0).lineTo(PORTAL.half, 0);
  for (const a of steps(0, PI, 20)) jamb.lineTo(PORTAL.half * cos(a), PORTAL.spring + PORTAL.half * sin(a));
  const r = c.w / 2;
  jamb.holes.push(new THREE.Path([[-r, 0], ...steps(PI, 0, 20).map((a) => [r * cos(a), c.t - r + r * sin(a)]), [r, 0]].map(([x, y]) => new THREE.Vector2(x, y))));
  put(plates, new THREE.ShapeGeometry(jamb, 1).rotateY(PI), [0, 0, -0.004]);

  // The deep arch into the pavilion: plated, a row of bare bulbs round its middle, a moulding at its far edge.
  const drumAt = (x) => ROUND.at + Math.sqrt(ROUND.r ** 2 - x * x);
  put(plates, vaulted(NECK.half, NECK.spring, WAY.to, (x) => drumAt(x), far(24, 14)), [0, 0, 0]);
  const bulb = way.seen(GLOBE);
  const around = archOf(NECK.half, NECK.spring, 26);
  const reach = NECK.spring * 2 + PI * NECK.half;
  const bulbs = 17;
  const [bead, socket] = [ball(0.032, far(6, 6), 4), turned([[0.05, 0], [0.044, 0.016], [0.024, 0.032]], far(9, 7))];
  for (let i = 0; i < bulbs; i += 1) {
    const s = 0.55 + (i / (bulbs - 1)) * (reach - 1.1);
    const a = Math.max(0, Math.min(PI, (s - NECK.spring) / NECK.half));
    const y = s < NECK.spring ? s : s > reach - NECK.spring ? reach - s : NECK.spring + NECK.half * sin(a);
    const at = [NECK.half * cos(a), y];
    const place = (d) => [at[0] - cos(a) * d, at[1] - sin(a) * d, WAY.to - 0.26];
    put(bulb, bead, place(0.05));
    put(brass, socket, place(0), [0, 0, a + PI / 2]);
  }
  put(brass, cast(ARCHIVOLT.map(([a, b]) => [a * 0.8, b * 0.62]), around.map(([x, y], i) => {
    const a = i < 2 ? 0 : i > 28 ? PI : ((i - 2) / 26) * PI;
    const z = drumAt(x);
    const n = [-x / ROUND.r, 0, -(z - ROUND.at) / ROUND.r];
    const t = [cos(a), sin(a), 0];
    const d = t[0] * n[0];
    const side = [t[0] - n[0] * d, t[1], -n[2] * d];
    const l = Math.hypot(...side);
    return { at: [x, y, z], out: n, side: side.map((v) => v / l) };
  })), [0, 0, 0]);
  // The drum's own bronze over that arch and beside it.
  const front = steps(-ROUND.step, ROUND.step, far(28, 18)).map((a) => {
    const x = ROUND.r * sin(a);
    const y = Math.abs(x) < NECK.half ? NECK.spring + Math.sqrt(NECK.half ** 2 - x * x) : 0;
    const z = ROUND.at + ROUND.r * cos(a);
    return { at: [x, y, z], to: [x, ROUND.drum, z], out: [-sin(a), 0, -cos(a)] };
  });
  put(plates, sheet(front), [0, 0, 0]);
  for (const s of [-1, 1]) { const a = s * 0.545; roundel(ROUND.r * sin(a), 3.78, ROUND.at + ROUND.r * cos(a), a + PI, 0.78); }

  ///////////////
  // The pavilion's iron
  ///////////////
  const light = once((add) => {
    const on = drumOf(1);
    const M = WINDOW.mid;
    const D = DRUMLIGHT;
    const stay = stays(add, on);
    add(brass, laid(on, round(0, M, D.r, far(56, 22)), RIM_SMALL, true));
    const wide = steps(-D.bar, D.bar, 4);
    for (const e of [-1, 1]) {
      add(gilt, laid(on, wide.map((u) => [u, M + e * D.bar]), BAR(0.02, 0.034)));
      stay([e * (D.r + 0.03), M], [e * D.bar, M], CAME(0.014));
      stay([0, M + e * (D.r + 0.03)], [0, M + e * D.bar], CAME(0.014));
      stay([e * D.high[1], D.high[0]], [e * D.bar, D.high[0]], CAME(0.011, 0.016));
    }
    add(brass, laid(on, round(0, D.high[0], D.high[1], far(36, 16)), CAME(0.028, 0.03), true));
    // Its panel, bent to the wall.
    add(dado, sheet(steps(-0.8, 0.8, 5).map((u) => { const p = on(u, 0); const q = 1 - 0.018 / ROUND.r; const at = [p.at[0] * q, 0.1, ROUND.at + (p.at[2] - ROUND.at) * q]; return { at, to: [at[0], 0.54, at[2]], out: p.out, u: ((u + 0.8) / 1.6) * 1.31 + 0.655, v0: 0, v1: 0.44 }; })));
  });
  for (const [, geometry] of light) geometry.translate(0, 0, -ROUND.at);
  for (let k = 1; k < 8; k += 1) for (const [material, geometry] of light) put(material, geometry, [0, 0, ROUND.at], [0, (k - 1) * ROUND.step, 0]);
  const drumRing = (y, section, material, all = false, n = far(36, 24)) => {
    const turns = all ? steps(0, TAU, n).slice(0, -1) : steps(ROUND.step, TAU - ROUND.step, n);
    put(material, cast(section, turns.map((a) => ({ at: [ROUND.r * sin(a), y, ROUND.at + ROUND.r * cos(a)], out: [-sin(a), 0, -cos(a)], side: [0, 1, 0] })), { closed: all }), [0, 0, 0]);
  };
  drumRing(0, SKIRT, bronze);
  drumRing(0, SILL, brass);
  drumRing(0, CORNICE.slice(1, -1), gilt);
  drumRing(1.13, CORNICE.map(([a, b]) => [a * 1.15, b]), gilt, true);
  const small = turned([[0.075, 0.64], [0.082, 0.665], [0.046, 0.73], [0.04, 2.5], [0.056, 2.525], [0.044, 2.56], [0.054, 2.68], [0.1, 2.88]], far(9, 6), -2.1, 4.2);
  const foot = cast([[0.025, 0], [0.025, 0.075], [0, 0.11], [0, 0.52], [0.04, 0.6], [-0.06, 0.645]], fronted(0.17, 0.2));
  const domed = laid((u, b) => domeOf(0)(u - ROUND.step / 2, b), steps(0.04, CROWN + 0.04, far(10, 8)).map((b) => [0, b]), both([[0, -0.05], [0.03, -0.05], [0.075, -0.022], [0.095, -0.03]])).translate(0, 0, -ROUND.at);
  const spray = leaf(0.045, 2.56, 0.23, 0.034);
  for (let k = 0; k < 9; k += 1) {
    const a = k * ROUND.step;
    const out = [-sin(a), 0, -cos(a)];
    if (k) {
      const at = (d) => [(ROUND.r - d) * sin(a), 0, ROUND.at + (ROUND.r - d) * cos(a)];
      put(bronze, foot, at(0.09), [0, a + PI / 2, 0]);
      put(bronze, small, at(0.11), [0, a + PI, 0]);
      if (!plain) for (const b of [-0.8, 0, 0.8]) put(gilt, spray, at(0.11), [0, a + PI + b, 0]);
    }
    put(gilt, cast(PLATE.map(([x, y]) => [x * 0.8, y * 0.62]), [k ? 0.64 : 4.1, 4.1].concat(k ? [] : [4.12]).slice(0, 2).map((y) => ({ at: [ROUND.r * sin(a), y, ROUND.at + ROUND.r * cos(a)], out, side: [cos(a), 0, -sin(a)] }))), [0, 0, 0]);
    put(bronze, domed, [0, 0, ROUND.at], [0, a, 0]);   // on up the dome
  }
  for (const b of HOOPS) put(gilt, cast(BAR(0.028, 0.045), steps(0, TAU, far(32, 24)).slice(0, -1).map((a) => ({ at: [ROUND.r * cos(b) * sin(a), ROUND.drum + ROUND.r * sin(b), ROUND.at + ROUND.r * cos(b) * cos(a)], out: [-cos(b) * sin(a), -sin(b), -cos(b) * cos(a)], side: [-sin(b) * sin(a), cos(b), -sin(b) * cos(a)] })), { closed: true }), [0, 0, 0]);
  // The boss at its crown.
  const crown = ROUND.drum + ROUND.r;
  put(brass, turned([[0.6, -0.1], [0.6, -0.15], [0.54, -0.17], [0.5, -0.13], [0.36, -0.1], [0.32, -0.15], [0.26, -0.17], [0.2, -0.13], [0.1, -0.16], [0.07, -0.26], [0.05, -0.3], [0.0, -0.32]].reverse(), far(28, 20)), [0, crown, ROUND.at]);


  ///////////////
  // The floor
  ///////////////
  const both2 = (draw, w, h, strength) => [canvasTex(far(w, w / 2), far(h, h / 2), (pen, a, b) => draw(pen, a, b, 'colour')), reliefOf(w / 2, h / 2, (pen, a, b) => draw(pen, a, b, 'height'), strength) ?? flatMap()].map((t) => wrapped(t));
  const [tiles, tilesHigh] = both2(drawFloor, 1280, 1536, 2.2);
  const [rose, roseHigh] = both2(drawRose, 1024, 1024, 2.2);
  const etch = canvasTex(far(2048, 1024), far(1024, 512), drawEtch);
  const ground = way.seen(FLOOR, { space: true, head: UNDER, uniforms: Object.fromEntries(Object.entries({ tiles, tilesHigh, rose, roseHigh, etch }).map(([k, value]) => [k, { value }])) });
  const floors = heap(room);
  const slab = (w, z0, z1) => floors.put(ground, new THREE.PlaneGeometry(w, z0 - z1).rotateX(-PI / 2), [0, UP, (z0 + z1) / 2]);
  slab(PORTAL.half * 2, 0, WAY.from);
  slab(WAY.half * 2, WAY.from, WAY.to);
  slab(NECK.half * 2, WAY.to, -18.1);
  floors.put(ground, new THREE.RingGeometry(0.8, ROUND.r, far(72, 40)).rotateX(-PI / 2), [0, UP, ROUND.at]);
  floors.done();
  room.children.at(-1).renderOrder = 1;

  ///////////////
  // The lamps
  ///////////////
  const cut = way.seen(CUT);
  const globe = ball(0.085, far(11, 8), far(6, 5));
  const cup = turned([[0.012, -0.014], [0.05, 0.016], [0.064, 0.05]], far(12, 8));
  const drop = bare(new THREE.OctahedronGeometry(0.016)).scale(0.8, 2.6, 0.8);
  const arm = tube([[0, -0.32, 0.06], [0, -0.40, 0.16], [0, -0.36, 0.30], [0, -0.24, 0.40], [0, -0.20, 0.46], [0, -0.09, 0.46]], 0.012, far(11, 7), 4);
  const cap = turned([[0.032, 0.076], [0.012, 0.098], [0, 0.126]], 7);
  for (const [, y, z] of LAMPS.hung) {
    put(brass, turned([[0, -0.6], [0.042, -0.545], [0.018, -0.46], [0.055, -0.4], [0.08, -0.32], [0.06, -0.24], [0.02, -0.17], [0.017, 0.26], [0.036, 0.29], [0.013, 0.33], [0.012, 1.6], [0.11, 1.7], [0.12, 1.79]], far(11, 8)), [0, y, z]);
    put(brass, hoop(0.30, 0.012, far(30, 20), 4), [0, y - 0.17, z], [PI / 2, 0, 0]);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + 0.26;
      const at = (r, h) => [sin(a) * r, y + h, z + cos(a) * r];
      put(brass, arm, [0, y, z], [0, a, 0]);
      put(brass, cup, at(0.46, -0.085));
      put(bulb, globe, at(0.46, 0));
      put(brass, cap, at(0.46, 0));
    }
    for (let i = 0; i < far(26, 0); i += 1) { const a = (i / 26) * TAU; put(cut, drop, [sin(a) * 0.30, y - 0.225 - (i % 2) * 0.012, z + cos(a) * 0.30], [0, a, 0]); }
    for (let i = 0; i < far(14, 0); i += 1) { const a = (i / 14) * TAU; put(cut, drop, [sin(a) * 0.085, y - 0.37, z + cos(a) * 0.085], [0, a, 0]); }
    put(cut, bare(new THREE.IcosahedronGeometry(0.05, 0)), [0, y - 0.64, z]);
  }
  const little = ball(0.072, far(11, 8), far(6, 5));
  for (let k = 1; k < WAY.bays; k += 1) for (const s of [-1, 1]) {
    const [x, y] = LAMPS.side;
    const z = ribAt(k);
    put(brass, tube([[s * 2.3, 2.12, z], [s * 2.24, 2.03, z], [s * 2.15, 2.06, z], [s * (x - 0.005), 2.16, z], [s * x, y - 0.09, z]], 0.0115, far(12, 8), 4), [0, 0, 0]);
    put(brass, cup, [s * x, y - 0.075, z], [0, 0, 0], [0.9, 0.9, 0.9]);
    put(bulb, little, [s * x, y, z]);
    put(brass, cap, [s * x, y, z], [0, 0, 0], [0.86, 0.86, 0.86]);
  }

  ///////////////
  // The fountain
  ///////////////
  const marble = way.lit(std('#C9BDAA', { rough: 0.3, flat: false }), { wear: `
  shut = max(hollow, 0.0);
  float n1 = gNoise(vInWay * 5.0);
  float vein = abs(gCloud(vInWay * 3.4 + n1, 4) - 0.5);
  tone = mix(tone, vec3(0.10, 0.085, 0.075), 0.75 * smoothstep(0.045, 0.0, vein) + 0.5 * smoothstep(0.5, 0.8, gNoise(vInWay * 2.1 + 9.0)));
  tone *= 0.82 + 0.3 * gNoise(vInWay * 30.0);
  tone = mix(tone, vec3(0.10, 0.12, 0.085), shut * 0.8 + 0.5 * smoothstep(0.10, 0.0, vInWay.y));
  rough = clamp(rough + 0.25 * shut + 0.12 * (n1 - 0.5), 0.08, 1.0);
` });
  const at0 = [0, 0, ROUND.at];
  put(marble, turned([[0.84, 0], [0.84, 0.05], [0.79, 0.09], [0.74, 0.16], [0.745, 0.27], [0.81, 0.35]], far(48, 28)), at0);
  put(brass, turned([[0.8, 0.345], [0.85, 0.365], [0.81, 0.385]], far(48, 28)), at0);
  put(marble, turned([[0.81, 0.38], [0.86, 0.425], [0.835, 0.465], [0.765, 0.46], [0.735, 0.42], [0.735, 0.30]], far(48, 28)), at0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.75, far(40, 24)).rotateX(-PI / 2), way.seen(POOL));
  pool.position.set(0, 0.375, ROUND.at);
  room.add(pool);
  // Cut columns in a ring, a shallow dish on them, a baluster, a smaller dish, and a spire.
  const facets = (section, n) => { const g = turned(section, n); g.computeVertexNormals(); return g; };   // each face flat
  put(brass, turned([[0.30, 0.30], [0.30, 0.40], [0.27, 0.42], [0.25, 0.41]], far(24, 14)), at0);
  const rod = facets([[0.03, 0.40], [0.046, 0.44], [0.03, 0.48], [0.036, 0.8], [0.03, 1.1], [0.046, 1.14], [0.03, 1.18]], 6);
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; put(cut, rod, [sin(a) * 0.205, 0, ROUND.at + cos(a) * 0.205], [0, a, 0]); }
  put(cut, facets([[0.09, 0.40], [0.12, 0.5], [0.05, 0.62], [0.08, 0.86], [0.05, 1.05], [0.12, 1.18]], 8), at0);
  put(brass, turned([[0.24, 1.17], [0.255, 1.185], [0.255, 1.205], [0.22, 1.215]], far(24, 14)), at0);
  put(cut, facets([[0.10, 1.205], [0.24, 1.22], [0.40, 1.27], [0.53, 1.35], [0.575, 1.41], [0.55, 1.415], [0.38, 1.33], [0.2, 1.29], [0.06, 1.285]], far(24, 14)), at0);
  put(cut, facets([[0.07, 1.28], [0.10, 1.34], [0.05, 1.42], [0.09, 1.6], [0.11, 1.7], [0.05, 1.86], [0.08, 1.95], [0.10, 2.02]], 8), at0);
  put(brass, turned([[0.10, 2.0], [0.12, 2.015], [0.12, 2.035], [0.09, 2.045]], 16), at0);
  put(cut, facets([[0.05, 2.03], [0.18, 2.06], [0.29, 2.13], [0.345, 2.20], [0.325, 2.205], [0.2, 2.12], [0.05, 2.10]], far(18, 12)), at0);
  put(cut, facets([[0.05, 2.09], [0.085, 2.2], [0.04, 2.3], [0.065, 2.5], [0.03, 2.72], [0.05, 2.8], [0.03, 2.86], [0.07, 2.95], [0.095, 3.04], [0.08, 3.04], [0.03, 2.96]], 8), at0);
  if (!plain) {
    const long2 = bare(new THREE.OctahedronGeometry(0.02)).scale(0.75, 3.2, 0.75);
    for (let i = 0; i < 24; i += 1) { const a = ((i + 0.5) / 24) * TAU; put(cut, long2, [sin(a) * 0.50, 1.255 - (i % 3 ? 0 : 0.03), ROUND.at + cos(a) * 0.50], [0, a, 0]); }
    for (let i = 0; i < 16; i += 1) { const a = ((i + 0.5) / 16) * TAU; put(cut, drop, [sin(a) * 0.29, 2.075, ROUND.at + cos(a) * 0.29], [0, a, 0], [1.1, 1.1, 1.1]); }
  }
  // The water: up out of the spire and over, from dish to dish, into the basin.
  const water = way.seen(FALL, { more: { transparent: true, depthWrite: false } });
  const falls = [
    [[0.012, 3.02], [0.03, 3.2], [0.07, 3.30], [0.125, 3.30], [0.18, 3.18], [0.225, 2.95], [0.255, 2.6], [0.27, 2.2]],
    [[0.34, 2.205], [0.365, 2.20], [0.385, 2.12], [0.405, 1.9], [0.42, 1.65], [0.43, 1.39]],
    [[0.57, 1.415], [0.59, 1.41], [0.605, 1.34], [0.615, 1.1], [0.62, 0.75], [0.62, 0.375]],
  ];
  for (const line of falls) {
    const skin = new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), far(28, 24));
    const mesh = new THREE.Mesh(skin, water);
    mesh.position.set(...at0);
    mesh.renderOrder = 3;
    room.add(mesh);
  }

  ///////////////
  // What has been left here
  ///////////////
  // A bench to look at the world from: cast ends, varnished slats gone dark.
  const wood = way.lit(std('#6B3D1C', { rough: 0.32, flat: false }), { wear: `
  shut = max(hollow, 0.0);
  float grain1 = gNoise(vec3(vInWay.x * 90.0, vInWay.y * 90.0, vInWay.z * 3.0));
  float grain2 = gNoise(vec3(vInWay.x * 240.0, vInWay.y * 240.0, vInWay.z * 9.0));
  tone *= 0.55 + 0.6 * grain1 + 0.25 * grain2;
  tone = mix(tone, vec3(0.42, 0.24, 0.11), max(-hollow, 0.0) * 0.5);
  rough = clamp(rough + 0.25 * (grain2 - 0.4) + 0.2 * (gNoise(vInWay * 9.0) - 0.5), 0.1, 1.0);
` });
  const [bx, bz] = [-1.86, bayAt(2)];
  const seat = (out, y, w, tip) => put(wood, block(0.024, w, 1.56, 0.005), [bx + out, y, bz], [0, 0, tip]);
  for (let i = 0; i < 5; i += 1) seat(0.25 - i * 0.088, 0.455 - 0.010 * sin((i / 4) * PI) - (i === 0 ? 0.008 : 0), 0.078, PI / 2 + (i === 0 ? -0.35 : 0));
  for (let i = 0; i < 4; i += 1) seat(-0.195 - i * 0.030, 0.52 + i * 0.098, 0.082, 0.28);
  for (const e of [-0.66, 0.66]) {
    const z = bz + e;
    const bar = (points, r, segs) => put(bronze, tube(points.map(([x, y]) => [bx + x, y, z]), r, far(Math.ceil(segs * 0.7), Math.ceil(segs / 2)), 5), [0, 0, 0]);
    bar([[0.30, 0.02], [0.27, 0.06], [0.22, 0.16], [0.24, 0.32], [0.22, 0.42], [0.05, 0.432], [-0.14, 0.43], [-0.2, 0.52], [-0.30, 0.90]], 0.019, 24);
    bar([[-0.30, 0.02], [-0.27, 0.07], [-0.19, 0.18], [-0.2, 0.32], [-0.14, 0.43]], 0.019, 12);
    bar([[-0.235, 0.66], [-0.1, 0.70], [0.12, 0.685], [0.25, 0.655], [0.275, 0.60], [0.235, 0.565], [0.205, 0.60], [0.22, 0.625]], 0.0165, 22);
    bar([[0.22, 0.17], [0.1, 0.24], [0.0, 0.30], [-0.1, 0.24], [-0.19, 0.18]], 0.012, 14);
    bar([[0.17, 0.42], [0.18, 0.55], [0.12, 0.685]], 0.013, 8);
  }
  // On it, a paper bag, and what has rolled out of it.
  const bag = turned([[0.0, 0.0], [0.046, 0.0], [0.05, 0.03], [0.046, 0.08], [0.049, 0.13], [0.054, 0.165], [0.049, 0.13]], 16);
  { const p = bag.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)); const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const q = (1 + 0.10 * sin(a * 3 + y * 60) * (0.2 + y * 6)) / Math.max(Math.abs(sin(a)) ** 1.6 + Math.abs(cos(a)) ** 1.6, 0.001) ** 0.6; p.setXYZ(i, x * q * 1.1 + 0.05 * y, y + (y > 0.16 ? 0.007 * (Math.round((a / TAU) * 16) % 2 ? 1 : -1) : 0), z * q * 0.62); } bag.computeVertexNormals(); }
  put(way.lit(std('#E9DFC6', { rough: 0.9, flat: false, side: THREE.DoubleSide }), { wear: `
  tone *= 0.72 + 0.4 * gCloud(vInWay * 26.0, 3);
  tone = mix(tone, vec3(0.55, 0.05, 0.04), 0.8 * step(0.80, fract((vInWay.x + vInWay.z) * 62.0)));
` }), bag, [bx + 0.06, 0.482, bz + 0.38], [0, 0.5, 0]);
  const sweets = ['#C8281C', '#2E8A34', '#E0A418', '#7A2A8A', '#E06A28'].map((color) => way.lit(std(color, { rough: 0.45, flat: false })));
  sweets.forEach((material, i) => {
    const [x, z] = [bx + 0.13 - 0.03 * i + 0.02 * sin(i * 5), bz + 0.27 - 0.05 * i + 0.012 * cos(i * 3)];
    put(material, ball(0.0105, 6, 4), [x, 0.492, z], [0, 0, 0], [1.5, 0.8, 1]);
    put(material, ball(0.0075, 5, 3), [x + 0.018, 0.4925, z], [0, 0, 0]);
  });
  // A spyglass on a cast pillar, turned on the world.
  const under = shadows(room);
  under.put(bx, bz, 1.0, 2.1);
  for (const e of [-0.66, 0.66]) for (const x of [0.29, -0.29]) under.put(bx + x, bz + e, 0.17, 0.17);
  under.put(1.92, bayAt(1), 0.62, 0.62);
  under.put(1.92, bayAt(1), 0.42, 0.42);
  under.done();
  spyglass(put, { brass, gilt, bronze, dark: way.lit(std('#1A1614', { rough: 0.3, flat: false })), cut, leather: way.lit(std('#4A1E12', { rough: 0.5, flat: false })) });
  // Someone's umbrella, left hooked over the rail by its red handle.
  umbrella(put, { cloth: way.lit(std('#23202C', { rough: 0.75, flat: false })), red: way.lit(std('#B01E14', { rough: 0.18, flat: false })), steel: brass, at: [2.2, 1.02, ribAt(3) - 0.62] });

  pile.done();
  way.move(0);
  const state = way.ready(room);
  let since = 0;
  return { idle: (t, drive) => way.move(t, drive), holding: (open) => {
    if (!open) since = 0;
    else since ||= performance.now();
    return state.holding && !(open && performance.now() - since > 2500);   // an open door is not looked through at nothing for long
  } };
}

// Level ground for a relief there is no page to draw.
const flatMap = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; };

function spyglass(put, { brass, gilt, bronze, dark, leather }) {
  const at = [1.92, 0, bayAt(1)];
  put(bronze, turned([[0.17, 0], [0.17, 0.025], [0.155, 0.045], [0.12, 0.06], [0.08, 0.1], [0.055, 0.17], [0.042, 0.56], [0.06, 0.61], [0.04, 0.66], [0.034, 1.08], [0.062, 1.14], [0.02, 1.19]], 16), at);
  for (const y of [0.17, 0.61, 1.15]) put(brass, hoop(y > 1 ? 0.064 : 0.06, 0.008, 16, 3), [at[0], y, at[2]], [PI / 2, 0, 0]);
  put(brass, turned([[0.02, 1.18], [0.02, 1.27], [0.032, 1.28], [0.032, 1.3], [0.0, 1.31]], 12), at);
  for (const e of [-1, 1]) put(brass, tube([[0, 0, 0], [0.05 * e, 0.012, 0], [0.066 * e, 0.06, 0], [0.066 * e, 0.12, 0]], 0.0085, 8, 6).rotateY(0.92), [at[0], 1.29, at[2]]);
  const look = new THREE.Matrix4().makeTranslation(at[0], 1.415, at[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, -0.92, 0, 'YXZ')));
  // Turned along its own length, the eye's end toward the way.
  const lay = (material, section, z, sides = 18) => put(material, turned(section, sides).rotateX(-PI / 2).translate(0, 0, z).applyMatrix4(look), [0, 0, 0]);
  lay(brass, [[0.05, 0], [0.062, 0.004], [0.062, 0.03], [0.055, 0.036], [0.055, 0.06], [0.05, 0.066]], 0.02 - 0.5 + 0.066);
  lay(leather, [[0.05, 0], [0.05, 0.34]], 0.28 - 0.15);
  lay(brass, [[0.05, 0], [0.058, 0.004], [0.058, 0.024], [0.05, 0.03], [0.05, 0.08]], -0.13 + 0.0);
  lay(brass, [[0.05, 0], [0.056, 0.004], [0.056, 0.022], [0.042, 0.028], [0.04, 0.16], [0.046, 0.165], [0.046, 0.18], [0.034, 0.186], [0.032, 0.31], [0.04, 0.316], [0.044, 0.33], [0.044, 0.352], [0.02, 0.356]].map(([r, y]) => [r, -y]).reverse(), 0.13);
  put(dark, new THREE.CircleGeometry(0.056, 20).rotateY(PI).translate(0, 0, -0.42).applyMatrix4(look), [0, 0, 0]);
}

function umbrella(put, { cloth, red, steel, at: [x, y, z] }) {
  const folds = turned([[0.004, 0], [0.012, 0.03], [0.026, 0.25], [0.036, 0.46], [0.034, 0.54], [0.02, 0.6], [0.008, 0.62]], 20);
  const p = folds.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.24 * sin(a * 7 + p.getY(i) * 8);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  folds.computeVertexNormals();
  const into = -0.085;                                 // it hangs on the way's side of the rail
  put(cloth, folds, [x + into, y - 0.86, z], [0.02, 0, 0.03]);
  put(steel, bare(new THREE.CylinderGeometry(0.004, 0.003, 0.09, 6)), [x + into, y - 0.89, z]);
  put(steel, bare(new THREE.CylinderGeometry(0.0055, 0.0055, 0.16, 8)), [x + into - 0.018, y - 0.17, z]);
  put(red, tube([[into - 0.018, -0.10, 0], [into - 0.022, -0.02, 0], [into + 0.02, 0.025, 0.004], [into + 0.075, 0.046, 0.008], [into + 0.135, 0.02, 0.012], [into + 0.15, -0.045, 0.014], [into + 0.12, -0.075, 0.014]], 0.0145, 18, 6), [x, y, z]);
}
