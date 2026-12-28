// The oval bridge, aft arch, captain's helm, stations and sprung CRT (frames 14–28, 33, 41–44).
// panel.js fits out the desk around the glazing.
import { THREE, box, canvasTex, sign, std } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN, DOORWAYS as WAYS, BRIDGE, CHAIR, HELM, RISE, STANDS, CADET, VIEWSCREEN, INLAY, CONES, CONTROL } from './plan.js';
import { PAL, TAU, clamp, hash, lit, mats, rod, smooth, speckle } from './kit.js';

export const AREAS = [PLAN.bridge];
export const DOORWAYS = [WAYS.bridgeDoor];

const { ceiling: HIGH, console: { arc: ARC, r1: DESK_BACK }, bays: BAYS, window: WIN } = BRIDGE;
const [WIDTH, LENGTH] = BRIDGE.oval;
const CENTRE = 0.4;
const REAR = 2.89;
const BACK = WAYS.bridgeDoor.at[2];
const bulkhead = { x: WIDTH * Math.sin(REAR), z: CENTRE + LENGTH * Math.cos(REAR) };
const door = { half: 0.915, spring: 1.89, top: 2.74, z: BACK + 0.055, travel: 0.99 };
const arm = { x: 0.585, y: 0.880, depth: 0.35 };
const pads = {
  depart: [1, 0.10, [PAL.red, PAL.pinkLight, PAL.red]],
  home: [-1, 0.10, [PAL.green, PAL.pinkLight, PAL.green]],
  radar: [-1, -0.055, [PAL.yellow]],
};
const padLength = (colors) => colors.length === 1 ? 0.094 : 0.17;

const v3 = (point) => new THREE.Vector3(...point);
const shape = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const roundAt = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];

function group(parent, name, at = [0, 0, 0]) {
  const part = new THREE.Group();
  part.name = `dodgers-${name}`;
  part.position.set(...at);
  parent.add(part);
  return part;
}

function mesh(parent, geometry, material, at = [0, 0, 0], name = '') {
  const part = new THREE.Mesh(geometry, material);
  part.name = name;
  part.position.set(...at);
  parent.add(part);
  return part;
}

function skin(color, options = {}) {
  return std(color, { flat: false, emissive: color, ei: 0.17, rough: 0.76, ...options });
}

function grain(color, fleck, scale, density, options = {}) {
  const paint = skin('#FFFFFF', { emissive: color, ei: 0.12, ...options });
  paint.map = speckle(color, fleck, scale, density);
  return paint;
}

let palette;
function paints() {
  palette ??= {
    deck: skin('#FFFFFF', { emissive: '#2C647C', ei: 0.22 }),
    wall: grain('#254A6C', '#58859A', 1, 0.9, { side: THREE.DoubleSide }),
    wallBlue: grain('#204363', '#58859A', 2, 0.74, { side: THREE.DoubleSide }),
    header: skin('#214458', { side: THREE.DoubleSide }),
    headerEdge: skin('#428098', { side: THREE.DoubleSide }),
    recess: skin('#0C243B', { side: THREE.DoubleSide }),
    roof: skin('#152C45', { side: THREE.DoubleSide }),
    seam: skin('#102637', { side: THREE.DoubleSide }),
    rim: skin('#2F7885', { side: THREE.DoubleSide }),
    rib: skin('#559AA4'),
    steel: skin('#275769'),
    door: skin('#216E78'),
    disc: skin('#0D3959'),
    cone: grain('#438D60', '#AAF288', 2, 1.8),
    ring: grain('#286480', '#80C6DA', 2, 1.35),
    plinth: skin('#182D3F'),
    plinthTop: skin('#285062'),
    chair: grain('#0A777F', '#36ACAE', 2, 0.9),
    shell: skin('#087C87'),
    cushion: grain('#09515F', '#43B9B4', 1, 2.4),
    inset: skin('#102A42'),
    grip: skin('#252747', { rough: 0.52 }),
    purple: skin('#A64AC1', { emissive: '#7C2A9C', ei: 0.35, rough: 0.42 }),
    stand: skin('#287184'),
    lamp: skin('#3B9C9F', { rough: 0.42 }),
    lampGlass: lit('#94DDD3'),
    case: skin('#132F44', { rough: 0.5 }),
    bevel: skin('#316473', { rough: 0.5 }),
    crtEdge: skin('#4CABAA', { emissive: '#4FBDB1', ei: 0.48 }),
  };
  return palette;
}

// An angular band between two profiles, with UVs for each span and smooth normals across it.
function strip(parent, a0, a1, rows, material, steps = 36, flip = false) {
  const points = [];
  const uv = [];
  const index = [];
  for (let j = 0; j < rows.length; j += 1) {
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      points.push(...rows[j](THREE.MathUtils.lerp(a0, a1, u)));
      uv.push(u, j / (rows.length - 1));
      if (j && i) {
        const k = j * (steps + 1) + i;
        const p = k - steps - 1;
        index.push(...(flip ? [p - 1, p, k, p - 1, k, k - 1] : [p - 1, k, p, p - 1, k - 1, k]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

// A cut plate whose rim stands `edge` proud of its outline and faces. `ease` is how far the rim
// rolls over, inside that same size; the light runs round it and round the outline's own curves.
function bevel(parent, outline, depth, edge, material, at, name, ease = edge) {
  const more = ease - edge;
  const fine = ease < 0.01;
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: depth - 2 * more, bevelEnabled: ease > 0, bevelThickness: ease, bevelSize: ease, bevelOffset: -more,
    bevelSegments: fine ? 2 : 3, curveSegments: fine ? 4 : 7,
  }).translate(0, 0, more);
  return mesh(parent, smoothed(geometry), material, at, name);
}

// A closed outline whose corners are turned at `r`, or at what its shorter side allows.
function softened(points, r) {
  const outline = new THREE.Shape();
  points.forEach(([x, y], i) => {
    const [from, to] = [points.at(i - 1), points[(i + 1) % points.length]].map(([px, py]) => {
      const long = Math.hypot(px - x, py - y);
      const k = Math.min(r, long * 0.48) / long;
      return [x + (px - x) * k, y + (py - y) * k];
    });
    outline[i ? 'lineTo' : 'moveTo'](...from);
    outline.quadraticCurveTo(x, y, ...to);
  });
  outline.closePath();
  return outline;
}

// A block with rolled edges, and a turned disc or post with rolled rims, each about its middle.
function block(parent, w, h, d, material, at, r = Math.min(w, h, d) * 0.3, steps = 2) {
  return mesh(parent, roundedBox(w, h, d, r, steps), material, at);
}

function turned(parent, top, bottom, high, material, at, name = '', r = Math.min(high * 0.4, 0.014)) {
  const points = [[0, -high / 2]];
  for (const [radius, end] of [[bottom, -1], [top, 1]]) {
    for (let i = 0; i <= 3; i += 1) {
      const a = (end < 0 ? 3 - i : i) * Math.PI / 6;
      points.push([radius - r + r * Math.cos(a), end * (high / 2 - r + r * Math.sin(a))]);
    }
  }
  points.push([0, high / 2]);
  const geometry = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), top < 0.03 ? 16 : 28);
  return mesh(parent, geometry, material, at, name);
}

function rounded(w, h, r) {
  const x = w / 2;
  const y = h / 2;
  const outline = new THREE.Shape();
  outline.moveTo(-x + r, -y);
  outline.lineTo(x - r, -y);
  outline.quadraticCurveTo(x, -y, x, -y + r);
  outline.lineTo(x, y - r);
  outline.quadraticCurveTo(x, y, x - r, y);
  outline.lineTo(-x + r, y);
  outline.quadraticCurveTo(-x, y, -x, y - r);
  outline.lineTo(-x, -y + r);
  outline.quadraticCurveTo(-x, -y, -x + r, -y);
  return outline;
}

function bar(parent, from, to, width, depth, material, towards, ease = Math.min(width, depth) * 0.3) {
  const a = v3(from);
  const b = v3(to);
  const along = b.clone().sub(a);
  const length = along.length();
  along.normalize();
  const normal = v3(towards);
  normal.addScaledVector(along, -normal.dot(along)).normalize();
  const side = new THREE.Vector3().crossVectors(along, normal);
  const part = block(parent, width, length, depth, material, a.lerp(b, 0.5).toArray(), ease, ease < 0.01 ? 1 : 2);
  part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, along, normal));
  return part;
}

function oval(a, y, inset = 0) {
  return [(WIDTH - inset) * Math.sin(a), y, CENTRE + (LENGTH - inset) * Math.cos(a)];
}

function archX(y, half, spring, top) {
  return y < spring ? half : half * Math.sqrt(Math.max(0, 1 - ((y - spring) / (top - spring)) ** 2));
}

function arch(half, base, spring, top, steps = 48) {
  const points = [[-half, base]];
  for (let i = 0; i <= steps; i += 1) {
    const a = Math.PI - i * Math.PI / steps;
    points.push([half * Math.cos(a), spring + (top - spring) * Math.sin(a)]);
  }
  points.push([half, base]);
  return points;
}

// The deck's painted light falls over the same inlay from one continuous texture.
function drawDeck(pen, w, h) {
  const ppm = w / (2 * WIDTH);
  const x = (m) => w / 2 - m * ppm;
  const y = (m) => h / 2 - (m - CENTRE) * ppm;
  pen.fillStyle = '#4387A2';
  pen.fillRect(0, 0, w, h);
  const tint = pen.createLinearGradient(0, 0, 0, h);
  tint.addColorStop(0, '#32698F');
  tint.addColorStop(0.45, '#4A92A9');
  tint.addColorStop(1, '#306B8B');
  pen.fillStyle = tint;
  pen.fillRect(0, 0, w, h);
  const pool = pen.createRadialGradient(x(0.1), y(-0.05), 0.12 * ppm, x(0.1), y(-0.05), 3.85 * ppm);
  pool.addColorStop(0, 'rgba(123,226,158,0.79)');
  pool.addColorStop(0.48, 'rgba(115,210,166,0.61)');
  pool.addColorStop(1, 'rgba(106,211,181,0)');
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 105000; i += 1) {
    pen.fillStyle = i % 3 ? '#BAEEDF' : '#123F6C';
    pen.globalAlpha = 0.07 + hash(i * 4 + 3) * 0.25;
    const span = 0.65 + hash(i * 4 + 4) * 1.6;
    pen.fillRect(hash(i * 4 + 1) * w, hash(i * 4 + 2) * h, span, span * 0.8);
  }
  pen.globalAlpha = 1;
  pen.lineJoin = 'round';

  // Long arcs alternate with the cut-ins beside the banks. The aft segment stops at the throat.
  const walk = INLAY.border;
  const sectors = [[0.16, 0.84], [0.84, 1.31], [1.31, 2.12], [2.12, 2.49], [2.49, 2.9]];
  for (const s of [-1, 1]) {
    const border = [];
    sectors.forEach(([lo, hi], k) => {
      const r = walk - (k % 2 ? 0.65 : 0);
      const next = k < sectors.length - 1 ? walk - (k % 2 ? 0 : 0.65) : r;
      for (let j = 0; j < 24; j += 1) {
        const a = THREE.MathUtils.lerp(lo, hi, j / 24);
        const radius = THREE.MathUtils.lerp(r, next, smooth((a - hi + 0.2) / 0.2));
        border.push([x(s * radius * Math.sin(a)), y(CENTRE + radius * 1.13 * Math.cos(a))]);
      }
    });
    border.push([x(s * (door.half + 0.36)), y(bulkhead.z)]);
    for (const [color, width, off] of [['#54899E', 0.145, -0.036], ['#1C4860', 0.112, 0]]) {
      pen.strokeStyle = color;
      pen.lineWidth = width * ppm;
      pen.beginPath();
      const shift = off * ppm;
      pen.moveTo(border[0][0], border[0][1] + shift);
      for (let i = 1; i < border.length - 1; i += 1) {
        const [u, v] = border[i];
        const [px, py] = border[i - 1], [nx, ny] = border[i + 1];
        const before = Math.min(0.48, 0.12 * ppm / Math.hypot(u - px, v - py));
        const after = Math.min(0.48, 0.12 * ppm / Math.hypot(u - nx, v - ny));
        pen.lineTo(u + (px - u) * before, v + (py - v) * before + shift);
        pen.quadraticCurveTo(u, v + shift, u + (nx - u) * after, v + (ny - v) * after + shift);
      }
      const [u, v] = border.at(-1);
      pen.lineTo(u, v + shift);
      pen.stroke();
    }
  }

  pen.strokeStyle = '#2B6578';
  pen.lineWidth = 0.026 * ppm;
  pen.beginPath();
  pen.moveTo(x(-1.08), y(-2.38));
  pen.lineTo(x(-1.26), y(0.95));
  pen.bezierCurveTo(x(-1.45), y(3.8), x(1.49), y(3.81), x(1.33), y(0.97));
  pen.lineTo(x(1.1), y(-2.38));
  pen.closePath();
  pen.stroke();
  pen.strokeStyle = PAL.inlay;
  pen.lineWidth = 0.038 * ppm;
  pen.beginPath();
  pen.moveTo(x(0), y(bulkhead.z + 0.29));
  pen.lineTo(x(0), y(3.8));
  pen.stroke();
  for (const [m, n] of [[0, bulkhead.z + 0.29], [0, 3.8], [-1.91, 0.81], [1.91, 0.81]]) {
    pen.beginPath();
    pen.ellipse(x(m), y(n), 0.064 * ppm, 0.084 * ppm, 0, 0, TAU);
    pen.stroke();
  }
}

function floor(parent, m) {
  m.deck.map ??= canvasTex(1440, 1620, drawDeck);
  const points = Array.from({ length: 97 }, (_, i) => {
    const [x, , z] = oval(-REAR + i * 2 * REAR / 96, 0);
    return [-x, z - CENTRE];
  });
  points.push([-0.89, bulkhead.z - CENTRE], [-0.89, BACK - 0.035 - CENTRE],
    [0.89, BACK - 0.035 - CENTRE], [0.89, bulkhead.z - CENTRE]);
  const geo = new THREE.ShapeGeometry(shape(points));
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + uv.getX(i) / (2 * WIDTH), 0.5 + uv.getY(i) / (2 * LENGTH));
  geo.rotateX(-Math.PI / 2).rotateY(Math.PI);
  mesh(parent, geo, m.deck, [0, 0.002, CENTRE], 'dodgers-bridge-floor');
}

// Glazing sits behind the desk's rim. The crown sweeps back above it into a low, deep header.
const sill = (a) => roundAt(a, DESK_BACK + 0.055, WIN.sill);
const headY = (a) => WIN.head - 0.3 * (Math.abs(a) / ARC) ** 2;
const head = (a) => oval(a, headY(a), 0.36);
const brow = (a) => oval(a, HIGH - 0.3, 1.40);
const eave = (a) => oval(a, HIGH, 1.72);

function shell(parent, m) {
  floor(parent, m);
  strip(parent, -ARC, ARC, [(a) => oval(a, 0, -0.16), sill], m.wallBlue, 48).name = 'dodgers-desk-backing';
  const pane = strip(parent, -ARC, ARC, [sill, head], mats().glass, 64);
  pane.name = 'dodgers-window';
  pane.userData.outside = 'window';

  const rail = (a, high, inset) => oval(a, headY(a) + high, 0.36 + inset);
  strip(parent, -ARC, ARC, [(a) => rail(a, -0.075, 0.05), (a) => rail(a, 0.075, 0.13), brow, eave], m.header, 64);
  strip(parent, -ARC, ARC, [(a) => rail(a, -0.045, 0.06), (a) => rail(a, 0.024, 0.105)], m.headerEdge, 64);
  strip(parent, -ARC, ARC, [
    (a) => roundAt(a, DESK_BACK - 0.015, WIN.sill - 0.04),
    (a) => roundAt(a, DESK_BACK - 0.025, WIN.sill + 0.10),
  ], m.rim, 64);
  const struts = group(parent, 'window-struts');
  for (const bearing of WIN.struts) {
    const b = bearing * 1.52;
    const side = Math.sign(b);
    const top = b + side * 0.32;
    const face = [-Math.sin(b), 0, -Math.cos(b)];
    const bottom = roundAt(b, DESK_BACK - 0.04, WIN.sill + 0.01);
    const end = oval(top, headY(top) + 0.05, 0.415);
    const rib = bar(struts, bottom, end, 0.228, 0.156, m.steel, face);
    rib.name = 'dodgers-strut';
    // The lit rib lies along the lower half of the strut's inner edge, in the strut's own frame.
    const long = v3(bottom).distanceTo(v3(end));
    block(rib, 0.066, long / 2, 0.031, m.rib, [0.062 * side, -long / 4, 0.073], 0.012);
    const shoulder = bar(struts, end, eave(top), 0.27, 0.17, m.headerEdge, [face[0], -0.9, face[2]]);
    shoulder.name = 'dodgers-strut-shoulder';
  }

  // The curved header carries inset wells. The well, its bevel and highlight share one
  // atlas so they stay together along the sweep of the window.
  if (!m.headerWells) {
    m.headerWells = skin('#FFFFFF', { emissive: '#183347', side: THREE.DoubleSide });
    m.headerWells.map = canvasTex(1536, 192, drawHeader);
  }
  strip(parent, -ARC, ARC, [(a) => rail(a, 0.075, 0.143), (a) => oval(a, HIGH - 0.315, 1.416)],
    m.headerWells, 96).name = 'dodgers-header-wells';

  const roofEdge = (a) => Math.abs(a) <= ARC ? eave(a) : oval(a, HIGH, 0.015);
  // The upper roof is continuous above the glazing, with darker fascia, seams and inset lamps.
  strip(parent, -Math.PI, Math.PI, [
    () => [0, HIGH + 0.03, CENTRE],
    (a) => oval(a, HIGH + 0.03, 2.52),
    (a) => roofEdge(a),
  ], m.roof, 80).name = 'dodgers-bridge-ceiling';

  const rim = (a) => oval(a, HIGH - 0.06, Math.abs(a) <= ARC ? 1.72 : 0.03);
  for (const a of [-2.68, -2.17, -1.66, -1.13, -0.57, 0, 0.57, 1.13, 1.66, 2.17, 2.68, Math.PI]) {
    const start = oval(a, HIGH - 0.08, 3.66);
    bar(parent, start, rim(a), 0.087, 0.115, m.header, [0, -1, 0]);
  }
  const fixture = group(parent, 'ceiling-lit');
  for (const [x, z, w, h, a] of [[-1.17, 1.73, 1.02, 0.48, -0.25], [1.17, 1.73, 1.02, 0.48, 0.25], [0, -1.63, 1.1, 0.36, 0]]) {
    const can = group(fixture, 'ceiling-fixture', [x, HIGH - 0.07, z]);
    can.rotation.set(Math.PI / 2, 0, a);
    bevel(can, rounded(w + 0.14, h + 0.11, 0.11), 0.075, 0.024, m.seam, [0, 0, -0.07]);
    bevel(can, rounded(w, h, 0.08), 0.004, 0.014, lit('#86D7D7'), [0, 0, 0.028]);
  }

  for (const s of [-1, 1]) {
    bay(parent, m, s);
    const a0 = s > 0 ? BAYS.to : -REAR;
    const a1 = s > 0 ? REAR : -BAYS.to;
    strip(parent, a0, a1, [(a) => oval(a, 0), (a) => oval(a, HIGH)], m.wall, 15).name = 'dodgers-aft-quarter';
    for (const a of [s * 2.51, s * 2.69]) {
      bar(parent, oval(a, 0, 0.01), oval(a, HIGH, 0.01), 0.026, 0.025, m.seam, [-Math.sin(a), 0, -Math.cos(a)]);
    }
  }
}

function drawHeader(pen, w, h) {
  const base = pen.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#274D60');
  base.addColorStop(1, '#315F76');
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  const cell = w / 9;
  for (let k = 0; k < 9; k += 1) {
    const x = cell * (k + 0.12);
    const wide = cell * 0.76;
    const rim = pen.createLinearGradient(0, 25, 0, h - 25);
    rim.addColorStop(0, '#255269');
    rim.addColorStop(1, '#5B91A4');
    const well = pen.createLinearGradient(0, 35, 0, h - 35);
    well.addColorStop(0, '#0C1C32');
    well.addColorStop(1, '#172D42');
    for (const [fill, padX, padY] of [[rim, 0, 25], [well, 5, 33]]) {
      pen.beginPath();
      pen.roundRect(x + padX, padY, wide - 2 * padX, h - 2 * padY, 14);
      pen.fillStyle = fill;
      pen.fill();
    }
  }
}

function bay(parent, m, side) {
  const start = oval(side * BAYS.from, 0);
  const end = oval(side * BAYS.to, 0);
  const a = v3(side > 0 ? end : start);
  const b = v3(side > 0 ? start : end);
  const mid = a.clone().lerp(b, 0.5);
  const axis = b.clone().sub(a);
  const w = axis.length() / 2;
  const frame = group(parent, 'bay', mid.toArray());
  frame.rotation.y = Math.atan2(-axis.z, axis.x);
  const half = w - 0.21;
  const shoulder = BAYS.top - 0.87;
  const opening = arch(half, BAYS.sill, shoulder, BAYS.top);

  const face = shape([[-w - 0.015, 0], [w + 0.015, 0], [w + 0.015, HIGH], [-w - 0.015, HIGH]]);
  face.holes.push(new THREE.Path(opening.map(([x, y]) => new THREE.Vector2(x, y))));
  mesh(frame, new THREE.ShapeGeometry(face), m.wall);
  const glass = mesh(frame, new THREE.ShapeGeometry(shape(opening)), mats().glass, [0, 0, -0.021], 'dodgers-window-bay');
  glass.userData.outside = 'window';
  const outer = arch(half + 0.16, BAYS.sill - 0.08, shoulder, BAYS.top + 0.18);
  const lip = shape(outer);
  lip.holes.push(new THREE.Path(opening.map(([x, y]) => new THREE.Vector2(x, y))));
  bevel(frame, lip, 0.065, 0.023, [m.steel, m.headerEdge], [0, 0, -0.04], 'dodgers-bay-arch', 0.034);

  // Close the shoulder between the end of the swept windscreen and the bay's chord.
  const b0 = side * ARC;
  const outerSide = oval(b0, 0);
  const p = [outerSide, [outerSide[0], HIGH, outerSide[2]], eave(b0), brow(b0), head(b0), sill(b0)];
  const close = new THREE.BufferGeometry();
  close.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  close.setIndex(THREE.ShapeUtils.triangulateShape(p.map(([x, y]) => new THREE.Vector2(x, y)), []).flat());
  close.computeVertexNormals();
  mesh(parent, close, m.wallBlue, [0, 0, 0], 'dodgers-window-shoulder');
  bar(parent, sill(b0), head(b0), 0.26, 0.17, m.steel, [-Math.sin(b0), 0, -Math.cos(b0)]);
}

function aft(parent, m) {
  const { half, spring, top, z } = door;
  const { x: wallX, z: wallZ } = bulkhead;
  const wallHalf = Math.max(wallX, half + 0.32);
  const inner = arch(half, 0, spring, top);
  const outer = arch(half + 0.105, 0, spring, top + 0.12);
  const wallFace = shape([[-wallHalf, 0], ...outer, [wallHalf, 0], [wallHalf, HIGH], [-wallHalf, HIGH]]);
  bevel(parent, wallFace, 0.075, 0, [m.wall, m.wallBlue], [0, 0, wallZ - 0.075], 'dodgers-door-wall');
  const surround = shape([...outer, ...inner.slice().reverse()]);
  bevel(parent, surround, 0.10, 0.018, [m.seam, m.steel], [0, 0, wallZ - 0.10], 'dodgers-door-surround', 0.026);

  // An arched reveal takes the wider room opening back to the existing passage's jambs.
  const back = arch(half, 0, spring, top - 0.035);
  const p = inner.flatMap(([x, y], i) => [[x, y, wallZ], [back[i][0], back[i][1], BACK + 0.001]]);
  const index = [];
  for (let i = 2; i < p.length; i += 2) index.push(i - 2, i - 1, i, i - 1, i + 1, i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  mesh(parent, geo, m.wallBlue, [0, 0, 0], 'dodgers-door-reveal');

  const leaves = [-1, 1].map((s) => {
    const leaf = group(parent, 'door-leaf', [0, 0, z]);
    leaf.userData.side = s;
    const side = inner.filter(([x]) => s * x >= -1e-6).map(([x, y]) => [x + s * 0.005, y]);
    side.push([s * 0.005, 0.008]);
    bevel(leaf, shape(side), 0.034, 0, [m.door, m.wallBlue], [0, 0, 0]);
    const disc = new THREE.CircleGeometry(0.56, 48, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    mesh(leaf, disc, m.disc, [s * 0.005, 1.38, 0.036]);
    mesh(leaf, disc.clone().rotateX(Math.PI), m.disc, [s * 0.005, 1.38, -0.001]);
    return leaf;
  });

  const dressing = group(parent, 'door-grille', [0, 0, wallZ + 0.009]);
  const lower = 2.89;
  const upper = 3.87;
  const grille = new THREE.Shape();
  grille.moveTo(-0.97, upper);
  grille.lineTo(0.97, upper);
  grille.lineTo(0.875, lower);
  for (let i = 1; i <= 32; i += 1) {
    const k = i / 32;
    grille.lineTo(0.875 * (1 - 2 * k), lower + 1.8 * k * (1 - k));
  }
  grille.closePath();
  bevel(dressing, grille, 0.029, 0.018, [m.recess, m.seam], [0, 0, 0]);
  for (const [y, w, center] of [[3.12, 0.88, 0.60], [3.31, 0.90, 0.32], [3.51, 0.92, 0], [3.72, 0.94, 0]]) {
    const ranges = center ? [[-w, -center], [center, w]] : [[-w, w]];
    for (const [left, right] of ranges) block(dressing, right - left, 0.034, 0.03, m.headerEdge, [(left + right) / 2, y, 0.053], 0.012);
  }

  // Bulkhead seams run down beside the grille and curl outward at the deck.
  const zSeam = wallZ + 0.004;
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      [s * 1.04, 4.58, zSeam], [s * 1.04, 2.77, zSeam], [s * 1.04, 1.02, zSeam],
      [s * 1.13, 0.76, zSeam], [s * 1.38, 0.57, zSeam + 0.08], [s * 1.72, 0.36, zSeam + 0.22],
    ].map(v3));
    mesh(parent, new THREE.TubeGeometry(curve, 40, 0.012, 6, false), m.seam);
  }

  const profile = [
    [0, 0], [0.072, 0.025], [0.133, 0.095], [0.18, 0.20], [0.235, 0.40], [0.31, 0.69],
    [0.39, 1.02], [0.48, 1.38], [0.57, 1.82], [0.66, 2.28], [0.72, 2.74], [0.76, 3.12],
  ];
  const lift = BRIDGE.cones.tip + 0.04;
  // Turned from a curve through the profile's points, so neither the cone nor its rings show a facet.
  const lathe = (points) => new THREE.LatheGeometry(
    new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((points.length - 1) * 2), 40);
  const rings = [[0.58, 0.282], [1.32, 0.465], [2.08, 0.62]];
  const cones = CONES.map(([x, zz]) => {
    const cone = group(parent, 'cone', [x * 1.03, lift, zz + 0.04]);
    mesh(cone, lathe(profile), m.cone);
    for (const [y, r] of rings) {
      mesh(cone, lathe([[r - 0.025, y - 0.075], [r + 0.045, y - 0.072], [r + 0.084, y - 0.043],
        [r + 0.087, y + 0.04], [r + 0.054, y + 0.072], [r + 0.005, y + 0.075]]), m.ring, [0, 0, 0], 'dodgers-cone-ring');
    }
    return cone;
  });
  return { leaves, cones };
}

// The shell and inset share the same backward sweep, with a broad top and a thick lower shoulder.
function chairBack(parent, m) {
  const outline = new THREE.Shape();
  outline.moveTo(-0.46, 0.50);
  outline.lineTo(0.46, 0.50);
  outline.bezierCurveTo(0.53, 0.82, 0.55, 1.43, 0.455, 1.67);
  outline.quadraticCurveTo(0.42, CHAIR.back - 0.035, 0.31, CHAIR.back - 0.035);
  outline.lineTo(-0.31, CHAIR.back - 0.035);
  outline.quadraticCurveTo(-0.42, CHAIR.back - 0.035, -0.455, 1.67);
  outline.bezierCurveTo(-0.55, 1.43, -0.53, 0.82, -0.46, 0.50);
  outline.closePath();
  const bend = (part, dx, dy, dz) => {
    const p = part.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i) * dx;
      const y = p.getY(i) * dy + 1.12 * (1 - dy);
      const rise = clamp((y - 0.55) / 1.2) ** 1.25;
      const back = -0.45 - 0.17 * rise - 0.019 * (x / 0.59) ** 2;
      p.setXYZ(i, x, y, back + (p.getZ(i) + dz) * (0.82 - 0.31 * rise));
    }
    smoothed(part.geometry);
  };
  bend(bevel(parent, outline, 0.265, 0.035, [m.chair, m.shell], [0, 0, 0], 'dodgers-chair-back', 0.075), 1.24, 1, 0);
  bend(bevel(parent, outline, 0.01, 0.018, m.cushion, [0, 0, 0]), 0.91, 0.84, 0.269);
  bend(bevel(parent, outline, 0.012, 0.014, m.cushion, [0, 0, 0]), 0.89, 0.74, -0.029);
}

function log(parent, m) {
  const book = group(parent, 'ships-log', [0.27, 0.71, 0.08]);
  book.rotation.set(-0.12, 1.02, 0.27);
  bevel(book, rounded(0.22, 0.31, 0.02), 0.009, 0.005, m.shell, [0, 0, -0.019]);
  bevel(book, rounded(0.20, 0.295, 0.018), 0.025, 0.003, skin('#BBCECE'), [0.004, 0, -0.011]);
  bevel(book, rounded(0.22, 0.31, 0.02), 0.008, 0.005, m.shell, [0, 0, 0.015]);
  block(book, 0.032, 0.298, 0.045, m.shell, [-0.098, 0, 0.004]);
  sign(book, 0.151, 0.214, (pen, w, h) => {
    pen.fillStyle = '#BEDCDD';
    pen.fillRect(0, 0, w, h);
    pen.textAlign = 'center';
    pen.font = `bold ${Math.round(w * 0.22)}px sans-serif`;
    pen.fillStyle = '#922E36';
    pen.fillText("SHIP'S", w / 2, h * 0.46);
    pen.fillText('LOG', w / 2, h * 0.68);
  }, { x: 0.013, z: 0.029, ppm: 640 });
  for (const y of [-0.087, 0.087]) block(book, 0.034, 0.017, 0.046, m.rim, [-0.098, y, 0.005]);
}

function helm(parent, m) {
  const chair = group(parent, 'chair', [CHAIR.at[0], 0, CHAIR.at[1]]);
  const base = bevel(chair, rounded(0.81, 0.72, 0.10), 0.065, 0.021, m.plinth, [0, 0.025, -0.14], '', 0.036);
  base.rotation.x = -Math.PI / 2;
  const pedestal = roundedBox(0.672, 0.29, 0.524, 0.045, 3);
  const corners = pedestal.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    const taper = 0.9306 - 0.0694 * corners.getY(i) / 0.145;
    corners.setX(i, corners.getX(i) * taper);
    corners.setZ(i, corners.getZ(i) * taper);
  }
  mesh(chair, smoothed(pedestal), m.plinthTop, [0, 0.24, -0.14]);
  const pan = bevel(chair, rounded(1.39, 0.98, 0.12), 0.17, 0.036, m.shell, [0, 0.38, -0.077], '', 0.065);
  pan.rotation.x = -Math.PI / 2;
  const seat = bevel(chair, rounded(0.88, 0.93, 0.14), 0.06, 0.031, m.chair, [0, CHAIR.seat - 0.091, -0.018], '', 0.05);
  seat.rotation.x = -Math.PI / 2;
  chairBack(chair, m);

  for (const s of [-1, 1]) {
    const profile = new THREE.Shape();
    profile.moveTo(-0.44, 0.48);
    profile.lineTo(0.42, 0.48);
    profile.quadraticCurveTo(0.56, 0.5, 0.52, 0.69);
    profile.lineTo(0.46, 0.86);
    profile.quadraticCurveTo(0.43, 0.891, 0.37, 0.891);
    profile.lineTo(0.26, 0.891);
    profile.quadraticCurveTo(0.22, 0.891, 0.197, 0.846);
    profile.lineTo(-0.22, 0.846);
    profile.quadraticCurveTo(-0.26, 0.891, -0.3, 0.891);
    profile.lineTo(-0.41, 0.891);
    profile.quadraticCurveTo(-0.51, 0.89, -0.51, 0.79);
    profile.lineTo(-0.51, 0.55);
    profile.quadraticCurveTo(-0.51, 0.49, -0.44, 0.48);
    const rest = bevel(chair, profile, arm.depth, 0.024, [m.chair, m.shell], [s * arm.x + arm.depth / 2, 0, -0.06], '', 0.03);
    rest.rotation.y = -Math.PI / 2;
    const cap = rounded(arm.depth - 0.013, 0.45, 0.019);
    for (const [side, z, colors] of Object.values(pads)) {
      if (side !== s) continue;
      const hole = rounded(0.167, padLength(colors) + 0.015, 0.021);
      cap.holes.push(new THREE.Path(hole.getPoints(4).map((p) => p.setY(p.y - z - 0.025))));
    }
    mesh(chair, new THREE.ShapeGeometry(cap, 8).rotateX(-Math.PI / 2), m.chair,
      [s * arm.x, 0.898, -0.025]);
    const outside = arm.x + arm.depth / 2;
    const port = bevel(chair, rounded(0.11, 0.055, 0.015), 0.006, 0.004, m.inset, [s * (outside + 0.005), 0.56, -0.24]);
    port.rotation.y = s * Math.PI / 2;
    for (const dz of [-0.026, 0.026]) {
      const pin = mesh(chair, new THREE.CircleGeometry(0.012, 20), m.rim, [s * (outside + 0.013), 0.56, -0.24 + dz]);
      pin.rotation.y = s * Math.PI / 2;
    }

    const grip = group(chair, 'pilot-grip', [s * arm.x, 0.909, 0.275]);
    turned(grip, 0.071, 0.081, 0.039, m.inset, [0, 0.015, 0]);
    turned(grip, 0.052, 0.062, 0.038, m.steel, [0, 0.044, 0]);
    rod(grip, [0, 0.05, 0], [-s * 0.015, 0.22, 0.045], 0.039, m.grip, 12);
    turned(grip, 0.046, 0.039, 0.085, m.grip, [-s * 0.015, 0.189, 0.036]).rotation.x = 0.19;
    const tip = mesh(grip, new THREE.SphereGeometry(0.032, 18, 10), m.purple, [-s * 0.016, 0.235, 0.045]);
    tip.scale.y = 0.54;
  }

  // Separate targets allow the chair and each of its recessed controls to be picked independently.
  const pad = (name, s, z, colors) => {
    const plate = group(parent, `arm-${name}`, [CHAIR.at[0] + s * arm.x, arm.y, CHAIR.at[1] + z]);
    const face = new THREE.Group();
    plate.add(face);
    const length = padLength(colors);
    const bezel = bevel(plate, rounded(0.145, length, 0.018), 0.008, 0.007, m.inset, [0, -0.008, 0]);
    bezel.rotation.x = -Math.PI / 2;
    const radius = 0.018;
    colors.forEach((color, i) => {
      const zz = (i - (colors.length - 1) / 2) * 0.044;
      turned(face, radius, radius + 0.003, 0.012, skin(color), [0, 0.004, zz]);
      mesh(face, new THREE.CircleGeometry(radius * 0.65, 24).rotateX(-Math.PI / 2), lit(color), [0, 0.011, zz]);
    });
    box(plate, 0.17, 0.052, length + 0.01, mats().hidden, 0, 0.022, 0, false);
    return face;
  };
  log(chair, m);
  return Object.fromEntries(Object.entries(pads).map(([name, measures]) => [name, pad(name, ...measures)]));
}

function drawScope(pen, w, h, cadet) {
  const wash = pen.createRadialGradient(w * 0.5, h * 0.47, 0, w * 0.5, h * 0.47, w * 0.57);
  wash.addColorStop(0, cadet ? '#56D695' : '#49DEAC');
  wash.addColorStop(1, '#11634B');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(7,93,65,0.68)';
  pen.lineWidth = 2;
  for (let i = 1; i < 7; i += 1) {
    pen.beginPath();
    pen.moveTo(w * i / 7, 0);
    pen.lineTo(w * i / 7, h);
    pen.moveTo(0, h * i / 7);
    pen.lineTo(w, h * i / 7);
    pen.stroke();
  }
  pen.strokeStyle = '#B8FFD0';
  pen.lineWidth = 2.3;
  for (const r of [0.15, 0.29]) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, h * r, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.13);
  pen.lineTo(w / 2, h * 0.87);
  pen.moveTo(w * 0.19, h / 2);
  pen.lineTo(w * 0.81, h / 2);
  pen.stroke();
  pen.fillStyle = 'rgba(4,61,49,0.14)';
  for (let y = 1; y < h; y += 4) pen.fillRect(0, y, w, 1);
}

function cadetRelief(panel, m, w, h) {
  const relief = sign(panel, w, h, (pen, width, height) => {
    const lines = [
      [[0.14, 0.18], [0.23, 0.18], [0.23, 0.67], [0.36, 0.67], [0.36, 0.82], [0.14, 0.82], [0.14, 0.18]],
      [[0.32, 0.16], [0.71, 0.16], [0.71, 0.62], [0.60, 0.62], [0.60, 0.46], [0.41, 0.46], [0.41, 0.62], [0.32, 0.62], [0.32, 0.16]],
      [[0.82, 0.18], [0.90, 0.18], [0.90, 0.82], [0.66, 0.82], [0.66, 0.67], [0.82, 0.67], [0.82, 0.18]],
    ];
    const lighting = pen.createLinearGradient(0, 0, 0, height);
    lighting.addColorStop(0, '#347E88');
    lighting.addColorStop(1, '#226476');
    pen.fillStyle = lighting;
    pen.fillRect(0, 0, width, height);
    pen.lineJoin = 'round';
    for (const [color, shift] of [['#5CA3A8', 1], ['#12384B', -2.5]]) {
      pen.strokeStyle = color;
      pen.lineWidth = 3;
      for (const coordinates of lines) {
        pen.beginPath();
        coordinates.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x * width, y * height + shift));
        pen.stroke();
      }
    }
  }, { z: -0.025, ry: Math.PI, ppm: 450 });
  relief.name = 'dodgers-cadet-relief';
  bevel(panel, rounded(0.12, 0.105, 0.02), 0.022, 0.009, m.steel, [0, -0.13, -0.031]);
}

function station(parent, m, { at: [x, z], cadet }) {
  const stand = group(parent, cadet ? 'stand-cadet' : 'stand', [x, 0, z]);
  stand.rotation.y = cadet ? Math.atan2(x, z) : Math.atan2(CHAIR.at[0] - x, CHAIR.at[1] - z);
  const w = cadet ? 0.79 : 0.65;
  const h = cadet ? 0.48 : 0.44;
  const y = cadet ? 1.12 : 1.025;
  const side = cadet ? -1 : Math.sign(x);
  const lampX = side * 0.33;
  // One cast bent support joins the back of the display to the companion mushroom lamp.
  const support = softened([
    [-0.07, 0.014], [-0.36, 0.014], [-0.38, 0.069], [-0.28, 0.80], [-0.11, y - 0.10],
    [-0.04, y - 0.15], [-0.16, 0.72], [-0.22, 0.18], [-0.045, 0.15],
  ], 0.07);
  const stem = bevel(stand, support, cadet ? 0.19 : 0.11, 0.016, [m.steel, m.headerEdge], [0.06, 0, 0], 'dodgers-stand-post', 0.03);
  stem.rotation.y = -Math.PI / 2;
  bar(stand, [0, 0.081, -0.35], [lampX, 0.089, -0.19], 0.078, 0.095, m.steel, [0, 1, 0]);
  bar(stand, [lampX, 0.075, -0.195], [lampX, 0.46, -0.14], 0.095, 0.09, m.steel, [0, 0, 1]);

  const lamp = group(stand, 'mushroom-lamp', [lampX, 0.49, -0.14]);
  turned(lamp, 0.134, 0.115, 0.042, m.steel, [0, 0, 0]);
  turned(lamp, 0.124, 0.115, 0.017, m.lampGlass, [0, 0.024, 0]);
  mesh(lamp, new THREE.SphereGeometry(0.137, 28, 9, 0, TAU, 0, Math.PI / 2).scale(1, 0.53, 1), m.lamp, [0, 0.032, 0]);

  const panel = group(stand, cadet ? 'cadet-panel' : 'stand-panel', [0, y, 0]);
  panel.rotation.x = -0.62;
  bevel(panel, rounded(w, h, 0.073), 0.08, 0.022, [m.stand, m.headerEdge], [0, 0, 0], '', 0.034);
  bevel(panel, rounded(w - 0.10, h - 0.084, 0.048), 0.01, 0.009, m.inset, [0, 0, 0.088]);
  sign(panel, w - 0.148, h - 0.13 - (cadet ? 0.045 : 0), (pen, width, height) => drawScope(pen, width, height, cadet),
    { y: cadet ? 0.022 : 0, z: 0.109, ppm: 520 }).name = 'dodgers-stand-screen';
  if (cadet) {
    cadetRelief(panel, m, w - 0.067, h - 0.05);
    for (const [i, color] of [PAL.lime, PAL.orange, PAL.pinkLight, PAL.green].entries()) {
      const lamp = mesh(panel, new THREE.SphereGeometry(0.018, 12, 8), skin(color), [-0.10 + i * 0.064, -0.159, 0.103]);
      lamp.scale.z = 0.55;
    }
  }

  if (cadet) {
    const sx = 0.22;
    const sz = 0.24;
    turned(stand, 0.17, 0.18, 0.048, m.steel, [sx, 0.024, sz]);
    turned(stand, 0.048, 0.072, 0.37, m.headerEdge, [sx, 0.223, sz]);
    turned(stand, 0.192, 0.175, 0.067, m.stand, [sx, 0.431, sz], 'dodgers-cadet-stool');
    mesh(stand, new THREE.SphereGeometry(0.193, 28, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.22, 1),
      m.chair, [sx, 0.464, sz]);
  }
}

function scanLines(pen, w, h) {
  for (let y = 0; y < h; y += 5) {
    pen.fillStyle = 'rgba(56,51,48,0.15)';
    pen.fillRect(0, y, w, 1.5);
    pen.fillStyle = 'rgba(255,250,235,0.13)';
    pen.fillRect(0, y + 2, w, 1);
  }
}

function drawInterference(pen, w, h) {
  const tone = pen.createRadialGradient(w * 0.48, h * 0.40, 0, w / 2, h / 2, w * 0.58);
  tone.addColorStop(0, '#B9B2A8');
  tone.addColorStop(1, '#77736D');
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  const wave = (x, k) => h * (0.096 + k * 0.133 + 0.045 * Math.sin(x * 15 + k * 1.7)
    + 0.027 * Math.cos(x * 34 - k * 2.2) + 0.013 * Math.sin(x * 74 + k * 3.3)
    + 0.012 * (hash(Math.round(x * 84) + k * 89) - 0.5));
  pen.strokeStyle = '#EBE4DA';
  pen.fillStyle = 'rgba(237,231,221,0.44)';
  pen.lineWidth = 2.3;
  for (let row = 0; row < 7; row += 1) {
    const n = 84;
    pen.beginPath();
    for (let i = 0; i <= n; i += 1) {
      const x = i / n;
      pen[i ? 'lineTo' : 'moveTo'](x * w, wave(x, row));
    }
    for (let i = n; i >= 0; i -= 1) {
      const x = i / n;
      pen.lineTo(x * w, wave(x, row) + h * (0.036 + 0.022 * Math.sin(x * 24 + row * 2.2)));
    }
    pen.closePath();
    pen.fill();
    pen.stroke();
  }
  for (let k = 0; k < 125; k += 1) {
    const x = hash(k * 6 + 2) * w;
    const y = hash(k * 6 + 5) * h;
    pen.beginPath();
    pen.ellipse(x, y, 2 + 9 * hash(k * 6 + 3), 0.9 + 2.9 * hash(k * 6 + 4), -0.08, 0, TAU);
    pen.fill();
    if (k % 3 === 0) pen.stroke();
  }
  scanLines(pen, w, h);
}

function drawRelay(pen, w, h) {
  pen.save();
  pen.translate(w * 0.48, h * 0.405);
  pen.rotate(-0.19);
  const panelW = w * 0.18, panelH = h * 0.16;
  pen.fillStyle = '#A9A99A';
  pen.fillRect(-w * 0.27, -h * 0.012, w * 0.54, h * 0.024);
  for (const x of [-w * 0.29, w * 0.11]) {
    pen.fillStyle = '#CFCCBD';
    pen.fillRect(x, -panelH / 2, panelW, panelH);
    pen.fillStyle = '#353B3A';
    pen.fillRect(x + 4, -panelH / 2 + 4, panelW - 8, panelH - 8);
    pen.fillStyle = '#85867B';
    for (let i = 1; i < 5; i += 1) pen.fillRect(x + i * panelW / 5, -panelH / 2 + 4, 2, panelH - 8);
    pen.fillRect(x + 4, -1, panelW - 8, 2);
  }
  const caseLight = pen.createLinearGradient(-w * 0.09, -h * 0.11, w * 0.075, h * 0.14);
  caseLight.addColorStop(0, '#F2EBDD');
  caseLight.addColorStop(0.55, '#A6A394');
  caseLight.addColorStop(1, '#393E3A');
  pen.fillStyle = caseLight;
  pen.beginPath();
  pen.roundRect(-w * 0.082, -h * 0.095, w * 0.164, h * 0.245, h * 0.033);
  pen.fill();
  pen.fillStyle = '#292D2C';
  pen.fillRect(-w * 0.048, h * 0.075, w * 0.096, h * 0.045);
  pen.fillStyle = '#FFF4D8';
  for (let i = -1; i <= 1; i += 1) pen.fillRect(w * i * 0.021 - 3, h * 0.092, 6, 5);

  // Parabolic antenna and feed horn, pointed toward the camera.
  const dish = pen.createLinearGradient(-w * 0.11, -h * 0.23, w * 0.12, -h * 0.02);
  dish.addColorStop(0, '#FFFAE9');
  dish.addColorStop(0.48, '#DCD7C5');
  dish.addColorStop(1, '#757A70');
  pen.beginPath();
  pen.ellipse(0, -h * 0.11, w * 0.111, h * 0.122, -0.11, 0, TAU);
  pen.fillStyle = dish;
  pen.fill();
  pen.lineWidth = h * 0.011;
  pen.strokeStyle = '#F8F0DB';
  pen.stroke();
  pen.strokeStyle = '#656B62';
  pen.beginPath();
  pen.moveTo(-w * 0.083, -h * 0.061);
  pen.lineTo(-w * 0.020, -h * 0.169);
  pen.lineTo(w * 0.088, -h * 0.142);
  pen.stroke();
  pen.fillStyle = '#293331';
  pen.beginPath();
  pen.ellipse(-w * 0.020, -h * 0.169, w * 0.014, h * 0.026, 0, 0, TAU);
  pen.fill();
  pen.restore();
}

function drawCommunications(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#171C1C');
  sky.addColorStop(0.62, '#424843');
  sky.addColorStop(1, '#9B9A8C');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 82; i += 1) {
    const size = 0.8 + 2.2 * hash(i * 3);
    pen.fillStyle = i % 7 ? '#DACEC061' : '#F6E8D8C2';
    pen.fillRect(w * hash(i * 3 + 1), h * 0.66 * hash(i * 3 + 2), size, size);
  }

  const x = w * 0.67, y = h * 1.54;
  const radius = h * 1.31;
  const planet = pen.createRadialGradient(w * 0.85, h * 0.42, 0, x, y, radius * 1.22);
  planet.addColorStop(0, '#D7D0BC');
  planet.addColorStop(0.48, '#B6B2A6');
  planet.addColorStop(0.76, '#777C75');
  planet.addColorStop(1, '#474F4C');
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
  pen.strokeStyle = '#D9D4C591';
  pen.lineWidth = h * 0.016;
  pen.stroke();
  pen.save();
  pen.clip();
  pen.fillStyle = planet;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 11; i += 1) {
    const y = h * (0.35 + i * 0.062);
    pen.strokeStyle = i % 3 ? '#404D4B38' : '#F2E9D560';
    pen.lineWidth = h * (0.01 + 0.014 * hash(i + 4));
    pen.beginPath();
    pen.moveTo(-w * 0.10, y + h * 0.41);
    pen.bezierCurveTo(w * 0.18, y + h * 0.17, w * 0.55, y - h * 0.14, w * 1.05, y);
    pen.stroke();
  }
  pen.restore();

  const moonX = w * 0.78, moonY = h * 0.21, moonR = h * 0.060;
  const moon = pen.createLinearGradient(moonX - moonR, moonY + moonR, moonX + moonR, moonY - moonR);
  moon.addColorStop(0, '#303836');
  moon.addColorStop(0.60, '#67706C');
  moon.addColorStop(1, '#C7C3B3');
  pen.beginPath();
  pen.arc(moonX, moonY, moonR, 0, TAU);
  pen.fillStyle = moon;
  pen.fill();

  drawRelay(pen, w, h);

  // The active channel's lower third, under the relay picture.
  pen.strokeStyle = '#F1E8D3B0';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.056, h * 0.087, w * 0.888, h * 0.826);
  pen.fillStyle = '#242D2CD9';
  pen.fillRect(w * 0.057, h * 0.69, w * 0.886, h * 0.22);
  pen.fillStyle = '#EEE4CE';
  pen.font = `bold ${Math.round(h * 0.070)}px monospace`;
  pen.fillText('COMMUNICATIONS', w * 0.083, h * 0.786);
  pen.font = `${Math.round(h * 0.047)}px monospace`;
  pen.fillText('CHANNEL OPEN', w * 0.083, h * 0.867);
  pen.beginPath();
  for (let i = 0; i <= 42; i += 1) {
    const s = i / 42;
    const height = Math.sin(s * 139) * Math.sin(s * 19) * Math.sin(s * Math.PI) * 0.066;
    pen[i ? 'lineTo' : 'moveTo'](w * (0.58 + s * 0.32), h * (0.804 + height));
  }
  pen.stroke();
  scanLines(pen, w, h);
}

// Where the tube's face and its case are cut across and up it, -1 to 1: close together round the
// corners, which turn at `TURN` of the half size each way, and shared, so glass and case meet.
const TURN = [0.13, 0.24];
const cuts = (turn, across) => [
  ...Array.from({ length: 6 }, (_, i) => -1 + turn * i / 6),
  ...Array.from({ length: across + 1 }, (_, i) => (1 - turn) * (2 * i / across - 1)),
  ...Array.from({ length: 6 }, (_, i) => 1 - turn * (5 - i) / 6),
];
const [ACROSS, UP] = [cuts(TURN[0], 14), cuts(TURN[1], 10)];

// The square's corners drawn in to round ones, the face inside them following toward the rim.
function roundCorner(u, v) {
  const reach = Math.max(Math.abs(u), Math.abs(v));
  if (reach < 1e-6) return [u, v];
  const over = [u, v].map((c, i) => Math.max(0, (Math.abs(c) / reach - 1 + TURN[i]) / TURN[i]));
  const [a, b] = over;
  if (!a || !b) return [u, v];
  const angle = a >= b ? b * Math.PI / 4 : Math.PI / 2 - a * Math.PI / 4;
  const rim = [Math.cos(angle), Math.sin(angle)];
  return [u, v].map((c, i) => c + Math.sign(c) * TURN[i] * (rim[i] - over[i]) * reach ** 6);
}

// A picture tube's edges bow out from its corners and the glass bulges forward at the centre.
function crtPoint(across, up, width, height, at, bow) {
  const [u, v] = roundCorner(across, up);
  return [
    u * width / 2 * (1 - 0.050 * v * v - 0.038 * v ** 10 * u ** 8),
    v * height / 2 * (1 - 0.080 * u * u - 0.033 * u ** 10 * v ** 8),
    at + bow * (1 - 0.52 * u * u - 0.48 * v * v),
  ];
}

function pictureGeometry(width, height, at, bow) {
  const geometry = new THREE.PlaneGeometry(2, 2, ACROSS.length - 1, UP.length - 1);
  const { position: p, uv } = geometry.attributes;
  for (let i = 0; i < p.count; i += 1) {
    const u = ACROSS[i % ACROSS.length];
    const v = -UP[Math.floor(i / ACROSS.length)];
    p.setXYZ(i, ...crtPoint(u, v, width, height, at, bow));
    uv.setXY(i, (u + 1) / 2, (v + 1) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function crtCase(parent, layers, material) {
  const edge = [
    ...ACROSS.slice(0, -1).map((u) => [u, -1]), ...UP.slice(0, -1).map((v) => [1, v]),
    ...ACROSS.slice(1).toReversed().map((u) => [u, 1]), ...UP.slice(1).toReversed().map((v) => [-1, v]),
  ];
  const points = layers.flatMap((layer) => edge.map(([u, v]) => crtPoint(u, v, ...layer)));
  const indices = [];
  for (let j = 1; j < layers.length; j += 1) {
    for (let k = 0; k < edge.length; k += 1) {
      const a = (j - 1) * edge.length + k;
      const b = (j - 1) * edge.length + (k + 1) % edge.length;
      const c = b + edge.length;
      const d = a + edge.length;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

let signals;
function viewscreen(parent, m) {
  const { at, wide, high, tilt, arms } = VIEWSCREEN;
  const frame = group(parent, 'viewscreen', at);
  frame.rotation.y = Math.PI;
  const enclosure = group(frame, 'viewscreen-enclosure', [0, 0.095, 0.204]);
  enclosure.rotation.x = tilt;
  // The frame starts a little down the case's side and rolls over its front edge to the inset.
  const outside = [wide, high + 0.08, 0.044, 0.045];
  const roll = [[0.004, 0.058], [0.016, 0.071], [0.038, 0.083], [0.072, 0.091]]
    .map(([less, at]) => [wide - less, high + 0.08 - less, at, 0.05]);
  const inset = [wide - 0.135, high - 0.063, 0.094, 0.060];
  const glass = [wide - 0.204, high - 0.123, 0.103, 0.084];
  crtCase(enclosure, [
    [wide * 0.84, high * 0.80, -0.27, 0.015], [wide * 0.92, high * 0.94, -0.20, 0.028], outside,
  ], m.case).name = 'dodgers-viewscreen-body';
  crtCase(enclosure, [outside, ...roll, inset], m.bevel).name = 'dodgers-viewscreen-frame';
  crtCase(enclosure, [inset, glass], m.crtEdge);
  const back = pictureGeometry(wide * 0.84, high * 0.80, 0.27, -0.015).rotateY(Math.PI);
  mesh(enclosure, back, m.case);
  signals ??= {
    idle: canvasTex(960, 544, drawInterference),
    sessions: canvasTex(960, 544, drawCommunications),
  };
  const image = new THREE.MeshBasicMaterial({ map: signals.idle, toneMapped: false });
  const picture = mesh(enclosure, pictureGeometry(...glass), image, [0, 0, 0.001], 'dodgers-viewscreen-picture');
  const reflection = new THREE.MeshPhysicalMaterial({
    color: '#B8E1E1', roughness: 0.23, clearcoat: 0.68, clearcoatRoughness: 0.29,
    transparent: true, opacity: 0.085, depthWrite: false,
  });
  mesh(enclosure, pictureGeometry(...glass), reflection, [0, 0, 0.005]);

  const hang = group(parent, 'viewscreen-arms');
  const [, y, z] = at;
  for (const s of [-1, 1]) {
    const x = s * arms;
    const pivot = [x, y + 0.10, z - 0.22];
    const head = [s * (arms + 0.23), HIGH - 0.16, z + 0.12];
    const start = v3(head);
    const tip = v3(pivot);
    const axis = start.clone().sub(tip).normalize();
    const top = tip.clone().addScaledVector(axis, 0.64);
    const end = tip.clone().addScaledVector(axis, 0.07);
    rod(hang, head, top.toArray(), 0.075, m.case, 16).name = 'dodgers-viewscreen-arm';
    rod(hang, top.toArray(), pivot, 0.017, m.steel, 9);
    const collar = turned(hang, 0.078, 0.078, 0.05, m.bevel, top.toArray());
    collar.quaternion.setFromUnitVectors(v3([0, 1, 0]), axis);
    const plate = block(hang, 0.25, 0.11, 0.23, m.steel, head, 0.03, 3);
    plate.rotation.z = s * 0.13;
    const cross = new THREE.Vector3().crossVectors(axis, v3([0, 0, 1])).normalize();
    const side = new THREE.Vector3().crossVectors(axis, cross);
    const coil = [];
    for (let i = 0; i <= 54; i += 1) {
      const a = i * TAU * 5 / 54;
      coil.push(end.clone().lerp(top, i / 54).addScaledVector(cross, 0.057 * Math.cos(a)).addScaledVector(side, 0.057 * Math.sin(a)));
    }
    mesh(hang, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 90, 0.010, 6, false),
      m.bevel, [0, 0, 0], 'dodgers-viewscreen-spring');
    mesh(hang, new THREE.SphereGeometry(0.102, 26, 16), m.case, pivot, 'dodgers-viewscreen-knob');
    const pin = [x + 0.16 * s, pivot[1], pivot[2]];
    rod(hang, [s * (wide / 2 - 0.075), pivot[1], pivot[2]], pin, 0.02, m.bevel, 8);
    mesh(hang, new THREE.SphereGeometry(0.034, 16, 10), m.steel, pin);
  }
  return picture;
}

function light(parent) {
  const fill = new THREE.HemisphereLight('#CBEEFF', '#4696A5', 1.48);
  parent.add(fill);
  const front = new THREE.PointLight('#D4F5FB', 9.0, 11, 1.7);
  front.position.set(0, HIGH - 0.55, 2.05);
  parent.add(front);
  const aft = new THREE.PointLight('#B1E3D9', 8, 11, 1.8);
  aft.position.set(-0.82, 3.62, -2.85);
  parent.add(aft);
}

export function build({ zones }) {
  const zone = zones.bridge;
  const m = paints();
  shell(group(zone, 'bridge-shell'), m);
  const panes = [];
  zone.traverse((part) => { if (part.userData.outside === 'window') panes.push(part); });
  const { leaves, cones } = aft(group(zone, 'aft-arch'), m);
  slide(leaves, 1);
  const pads = helm(group(zone, 'helm'), m);
  const stations = group(zone, 'stations');
  for (const each of [...STANDS, CADET]) station(stations, m, each);
  const picture = viewscreen(group(zone, 'crt'), m);
  light(zone);
  return { leaves, cones, picture, pads, panes, last: null };
}

export const controls = [
  {
    id: CONTROL.helm,
    part: 'dodgers-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit, and fly from here",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: RISE },
  },
  {
    id: CONTROL.screen,
    part: 'dodgers-viewscreen',
    kind: 'screen',
    act: 'sessions',
    label: 'Viewscreen: every session',
    seconds: 0.4,
  },
  ...[
    ['arm-take-off', 'depart', 'depart', 'Chair arm: take off'],
    ['arm-home', 'home', 'home', 'Chair arm: fly home'],
    ['arm-radar', 'radar', 'scanner', 'Chair arm: radar, look outside'],
  ].map(([id, pad, act, label]) => ({
    id,
    part: `dodgers-arm-${pad}`,
    kind: 'button',
    act,
    label,
    seconds: 0.6,
    move: (p, parts) => {
      const inner = parts?.pads?.[pad];
      if (inner) inner.position.y = -0.009 * Math.sin(Math.PI * clamp(p));
    },
  })),
  {
    id: 'cadet',
    part: 'dodgers-cadet-panel',
    kind: 'panel',
    act: 'reply',
    label: "Cadet's station: answer the latest session",
    seconds: 0.5,
  },
];

function slide(leaves, open) {
  for (const leaf of leaves) {
    leaf.userData.open = open;
    leaf.position.x = leaf.userData.side * door.travel * smooth(open);
  }
}

// The aft door responds to the player on either side. The CRT switches to its link face with the session list.
export function idle(t, parts, drive = {}) {
  if (!parts?.leaves) return;
  const dt = parts.last === null ? 0.1 : clamp(t - parts.last, 0, 0.1);
  parts.last = t;
  const feet = drive.feet;
  const near = !!feet && Math.hypot(feet.x, feet.z - BACK + 0.08) < 2.2 && Math.abs(feet.y ?? 0) < 1;
  const open = parts.leaves[0].userData.open;
  const next = clamp(open + dt * (near ? 3.2 : -2.2));
  if (next !== open) slide(parts.leaves, next);

  // The aft passage turns before it meets any other room. Beyond that turn a frustum can
  // intersect the panes through solid walls, which would queue a hidden draw of the hangar.
  if (drive.zone) {
    const visible = drive.zone === 'bridge' || (drive.zone === 'passage' && next > 0);
    for (const pane of parts.panes) pane.visible = visible;
  }

  const linked = drive.screen === 'sessions' || drive.screen === 'flight';
  const signal = linked ? signals.sessions : signals.idle;
  parts.picture.material.map = signal;
}
