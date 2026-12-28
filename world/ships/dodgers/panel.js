// The bridge console, from its window sill to its recessed kick. Each bank follows the forward
// arc, with shallower wings under the aft windows. The starburst opens the outside view.
import { THREE, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { BRIDGE, CONTROL } from './plan.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { HAND, PAL, TAU, cel, lit, mats, smooth, clamp, hash, polar } from './kit.js';

export const AREAS = [];
export const DOORWAYS = [];

const { r0: INNER, r1: OUTER, arc: ARC, top: TOP } = BRIDGE.console;
const DEPTH = OUTER - INNER;
const DROP = 0.145;                                       // the desk is lower along its inner edge
const LIP = TOP - DROP;
const KICK = 0.45;
const TRIM_TOP = KICK + 0.012;
const LEAN = Math.atan2(DROP, DEPTH);
const REST = -0.32;
const PULL = 0.95;
const TURNS = 3;
const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY = new THREE.Matrix4();
const FLAT = -Math.PI / 2;

///////////////
// Placing
///////////////

// Local x runs across a bank and local z points toward the room.
function frame(bearing, radius, height) {
  return new THREE.Matrix4().makeRotationY(bearing + Math.PI).setPosition(...polar(bearing, radius, height));
}

function at(base, x, y, z, tilt = 0, turn = 0) {
  return base.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(x, y, z));
}

function onDesk(bearing, depth = DEPTH / 2) {
  return at(frame(bearing, INNER + depth, LIP + DROP * depth / DEPTH), 0, 0, 0, LEAN);
}

function place(parent, object, matrix, name) {
  matrix.decompose(object.position, object.quaternion, object.scale);
  object.name = name;
  parent.add(object);
  return object;
}

function holder(parent, matrix, name = '') {
  const group = place(parent, new THREE.Group(), matrix, name);
  group.userData.inner = new THREE.Group();
  group.add(group.userData.inner);
  return group;
}

function target(group, w, h, d, x = 0, y = h / 2, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats().hidden);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

function mesh(parent, geometry, material, matrix, name = '') {
  return place(parent, new THREE.Mesh(geometry, material), matrix, name);
}

// Each static material makes one draw per area. Moving controls and screen art keep their meshes.
function batch() {
  const lists = new Map();
  return {
    add(geometry, material, matrix = IDENTITY) {
      const piece = geometry.index ? geometry.toNonIndexed() : geometry;
      if (piece !== geometry) geometry.dispose();
      piece.applyMatrix4(matrix);
      if (!lists.has(material)) lists.set(material, []);
      lists.get(material).push(piece);
    },
    into(parent) {
      for (const [material, pieces] of lists) {
        const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
        const positions = new Float32Array(count * 3);
        const normals = new Float32Array(count * 3);
        const uv = material.map ? new Float32Array(count * 2) : null;
        let offset = 0;
        for (const piece of pieces) {
          positions.set(piece.attributes.position.array, offset);
          normals.set(piece.attributes.normal.array, offset);
          if (uv) uv.set(piece.attributes.uv.array, offset / 3 * 2);
          offset += piece.attributes.position.array.length;
          piece.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        parent.add(new THREE.Mesh(geometry, material));
      }
      lists.clear();
    },
  };
}

const plane = (w, h) => new THREE.PlaneGeometry(w, h);
const bar = (w, h, d) => roundedBox(w, h, d, Math.min(w, h, d) * 0.4);

///////////////
// Eased shapes
///////////////

// A closed skin over rings of points, each [x, y, z, nx, ny, nz], listed from the foot up. A ring
// of one point closes an end.
function skin(rings) {
  const positions = [];
  const normals = [];
  const put = (...corners) => corners.forEach((v) => {
    positions.push(v[0], v[1], v[2]);
    normals.push(v[3], v[4], v[5]);
  });
  for (let i = 1; i < rings.length; i += 1) {
    const [low, high] = [rings[i - 1], rings[i]];
    const count = Math.max(low.length, high.length);
    for (let j = 0; j < count; j += 1) {
      const k = (j + 1) % count;
      if (low.length > 1) put(low[j], low[k], high[high.length > 1 ? k : 0]);
      if (high.length > 1) put(low[low.length > 1 ? j : 0], high[k], high[j]);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// Enough sides for a round part of this radius to keep a round outline at arm's length.
const around = (r) => (r < 0.015 ? 8 : r < 0.03 ? 12 : r < 0.08 ? 20 : r < 0.15 ? 24 : 32);

// A profile of [radius, height, outward, upward] turned about y.
function turned(profile, sides) {
  return skin(profile.map(([r, y, out, up]) => {
    const long = Math.hypot(out, up);
    return Array.from({ length: r > 0 ? sides : 1 }, (_, i) => {
      const a = i / sides * TAU;
      return [r * Math.sin(a), y, r * Math.cos(a), out / long * Math.sin(a), up / long, out / long * Math.cos(a)];
    });
  }));
}

// A drum about the origin, its upper rim rolled over; the foot stands on something and stays open.
// A roll of 0 leaves the top open too, for a cap of the same radius.
function drum(top, base, h, roll = Math.min(0.008, h * 0.4, top * 0.3)) {
  const lean = (base - top) / h;
  const steps = roll < 0.007 ? 1 : 2;
  const rim = roll ? Array.from({ length: steps + 1 }, (_, i) => {
    const a = i / steps * Math.PI / 2;
    return [top - roll + roll * Math.cos(a), h / 2 - roll + roll * Math.sin(a), Math.cos(a), Math.sin(a)];
  }) : [[top, h / 2, 1, lean]];
  return turned([[base, -h / 2, 1, lean], ...rim, ...(roll ? [[0, h / 2, 0, 1]] : [])], around(base));
}

// A bar of round stock along y, both rims rolled.
function roller(r, h) {
  const roll = Math.min(0.006, h * 0.3, r * 0.3);
  const rim = [0, Math.PI / 2];
  const end = (a, side) => [r - roll + roll * Math.cos(a), side * (h / 2 - roll + roll * Math.sin(a)), Math.cos(a), side * Math.sin(a)];
  return turned([[0, -h / 2, 0, -1], ...rim.toReversed().map((a) => end(a, -1)), ...rim.map((a) => end(a, 1)), [0, h / 2, 0, 1]], around(r));
}

function cap(r, rise, rows = r < 0.03 ? 2 : r < 0.08 ? 4 : 6) {
  return new THREE.SphereGeometry(r, around(r), rows, 0, TAU, 0, Math.PI / 2).scale(1, rise, 1);
}

// A moulded block standing on y = 0: rounded corners and a rolled upper edge. Its top is `taper`
// of its foot and slopes from h at the back to `low` at the front. The hidden foot stays open.
function moulded(w, h, d, { taper = 1, low = h, corner = Math.min(0.026, Math.min(w, d) * 0.22), roll = Math.min(0.01, h * 0.45, Math.min(w, d) * 0.2) } = {}) {
  const radius = Math.max(corner, roll);
  const arc = radius < 0.004 ? 1 : radius > 0.05 ? 6 : radius > 0.025 ? 3 : 2;
  const steps = roll < 0.0095 ? 1 : 2;
  const slope = (h - low) / d;
  const height = (z) => low + slope * (d / 2 - z);
  const top = [0, 1, slope].map((value) => value / Math.hypot(1, slope));
  const outline = [[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([x, z], quarter) => Array.from({ length: arc + 1 }, (_, i) => {
    const a = (quarter + i / arc) * Math.PI / 2;
    return { x, z, out: [Math.sin(a), Math.cos(a)] };
  }));
  const spot = ({ x, z, out }, scale, inset) => [
    x * (w / 2 * scale - radius) + out[0] * (radius - inset),
    z * (d / 2 * scale - radius) + out[1] * (radius - inset),
  ];
  const rings = [outline.map((point) => {
    const [x, z] = spot(point, 1, 0);
    return [x, 0, z, point.out[0], 0, point.out[1]];
  })];
  for (let i = 0; i <= steps; i += 1) {
    const [cos, sin] = [Math.cos(i / steps * Math.PI / 2), Math.sin(i / steps * Math.PI / 2)];
    rings.push(outline.map((point) => {
      const r = Math.min(roll, height(spot(point, taper, 0)[1]) * 0.6);
      const [x, z] = spot(point, taper, r * (1 - cos));
      const n = [point.out[0] * cos + top[0] * sin, top[1] * sin, point.out[1] * cos + top[2] * sin];
      const long = Math.hypot(...n);
      return [x, height(z) - r * (1 - sin), z, ...n.map((value) => value / long)];
    }));
  }
  rings.push([[0, height(0), 0, ...top]]);
  return skin(rings);
}

const block = (w, h, d, ease) => moulded(w, h, d, ease).translate(0, -h / 2, 0);
const slab = (w, h, d, taper = 0.9) => moulded(w, h, d, { taper });
const wedge = (w, d, low, high) => moulded(w, high, d, { low });
// The same moulding lying against a face: w across, h up it, its eased side toward the viewer.
const panel = (w, h, d, ease) => moulded(w, d, h, ease).translate(0, -d / 2, 0).rotateX(Math.PI / 2);

// The raised lip round a picture w by h, standing on the picture's own plane.
function lip(w, h) {
  const corner = 0.014;
  const profile = [[0.0165, -0.004, 1, 0], [0.0135, 0.0035, 0.7, 0.7], [0.007, 0.006, 0, 1], [0.001, 0.0035, -0.7, 0.7], [-0.003, 0.0005, -1, 0]];
  return skin(profile.map(([past, rise, out, up]) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([x, z], quarter) => [0, 1, 2].map((i) => {
    const a = (quarter + i / 2) * Math.PI / 2;
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    return [x * (w / 2 - corner) + sin * (corner + past), rise, z * (h / 2 - corner) + cos * (corner + past), sin * out, up, cos * out];
  })))).rotateX(Math.PI / 2);
}

// The domed head of a fastener.
const screw = (r) => turned([[r, 0, 0.6, 1], [0, r * 0.35, 0, 1]], 8);

// A small lens in its collar, the painted lens laid over it from above.
function lens(width) {
  const geometry = turned([[0.465, 0, 1, 0.2], [0.4, 0.08, 0.5, 1], [0, 0.16, 0, 1]]
    .map(([r, y, out, up]) => [r * width, y * width, out, up]), 12);
  const at = geometry.attributes.position;
  const uv = Array.from({ length: at.count }, (_, i) => [0.5 + at.getX(i) / width, 0.5 - at.getZ(i) / width]).flat();
  return geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// An upright outline `depth` thick, its edges eased within its own size.
function prism(points, depth, ease) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const bevel = { bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2 };
  return smoothed(new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * ease, ...bevel }), 0.9).translate(0, 0, ease);
}

function rod(from, to, radius, sides = 10) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const axis = b.clone().sub(a);
  return new THREE.CylinderGeometry(radius, radius, axis.length(), sides, 1, true)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize())).translate(...a.lerp(b, 0.5));
}

function picture(draw, w, h, options = {}) {
  const map = canvasTex(Math.round(w * 680), Math.round(h * 680), draw);
  return new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false, ...options });
}

function stroke(pen, points) {
  pen.beginPath();
  pen.moveTo(...points[0]);
  for (const point of points.slice(1)) pen.lineTo(...point);
  pen.stroke();
}

function circle(pen, x, y, r) {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
}

function display(pen, w, h, edge, inside) {
  const fill = pen.createLinearGradient(0, 0, w * 0.1, h);
  fill.addColorStop(0, edge);
  fill.addColorStop(1, inside);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
}

///////////////
// Instrument faces
///////////////

function drawDial(pen, w, h) {
  display(pen, w, h, '#416E79', '#183747');
  const [cx, cy, r] = [w * 0.36, h * 0.5, h * 0.43];
  circle(pen, cx, cy, r);
  pen.fillStyle = '#C7D5A0';
  pen.fill();
  pen.strokeStyle = '#203944';
  pen.lineWidth = h * 0.033;
  pen.stroke();
  for (let i = 0; i < 14; i += 1) {
    const a = i / 14 * TAU;
    stroke(pen, [0.77, 0.93].map((f) => [cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f]));
  }
  pen.strokeStyle = '#9D5478';
  pen.lineWidth = h * 0.013;
  const trace = Array.from({ length: 25 }, (_, i) => {
    const a = i / 24 * TAU;
    const radius = r * (0.47 + 0.25 * hash((i % 24) + 14));
    return [cx + Math.sin(a) * radius, cy + Math.cos(a) * radius];
  });
  stroke(pen, trace);
  pen.fillStyle = '#132B39';
  pen.fillRect(w * 0.74, h * 0.12, w * 0.18, h * 0.76);
  pen.fillStyle = '#75B471';
  for (let i = 0; i < 7; i += 1) pen.fillRect(w * 0.76, h * (0.17 + i * 0.106), w * 0.14, h * 0.024);
}

function drawCross(pen, w, h) {
  display(pen, w, h, '#589337', '#193E28');
  pen.strokeStyle = '#AAF269';
  pen.lineWidth = h * 0.025;
  for (const size of [0.28, 0.39, 0.47]) {
    circle(pen, w / 2, h / 2, h * size);
    pen.stroke();
  }
  stroke(pen, [[w * 0.08, h / 2], [w * 0.92, h / 2]]);
  stroke(pen, [[w / 2, h * 0.08], [w / 2, h * 0.92]]);
  circle(pen, w * 0.64, h * 0.34, h * 0.034);
  pen.fillStyle = '#D8FF99';
  pen.fill();
}

function drawStrip(pen, w, h) {
  display(pen, w, h, '#466C26', '#254624');
  for (let i = 0; i < 14; i += 1) {
    const high = h * (0.39 + hash(i + 6) * 0.37);
    pen.fillStyle = i > 10 ? '#548342' : i % 3 ? '#AEDD67' : '#E1F588';
    pen.fillRect(w * (0.04 + i * 0.067), h * 0.84 - high, w * 0.047, high);
  }
}

function drawGrid(pen, w, h) {
  display(pen, w, h, '#589E41', '#A5DA54');
  pen.strokeStyle = '#D7FB7F';
  pen.lineWidth = h * 0.013;
  for (let i = 1; i < 7; i += 1) stroke(pen, [[w * i / 7, 0], [w * i / 7, h]]);
  for (let i = 1; i < 5; i += 1) stroke(pen, [[0, h * i / 5], [w, h * i / 5]]);
  pen.strokeStyle = '#F0FDA2';
  pen.lineWidth = h * 0.02;
  stroke(pen, [[w * 0.06, h * 0.71], [w * 0.3, h * 0.71], [w * 0.41, h * 0.58], [w * 0.64, h * 0.58], [w * 0.74, h * 0.26], [w * 0.92, h * 0.26]]);
}

function drawRadar(pen, w, h) {
  pen.save();
  pen.beginPath();
  pen.roundRect(0, 0, w, h, h * 0.095);
  pen.clip();
  display(pen, w, h, '#13BC88', '#07A56D');
  const [cx, cy, r] = [w / 2, h * 0.52, h * 0.405];
  pen.fillStyle = '#7DC64B';
  pen.fillRect(0, cy - h * 0.047, w, h * 0.094);
  pen.strokeStyle = '#D6F66C';
  pen.lineWidth = h * 0.006;
  for (const f of [-0.038, 0, 0.038]) stroke(pen, [[0, cy + f * h], [w, cy + f * h]]);
  circle(pen, cx, cy, r);
  const plot = pen.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  plot.addColorStop(0, '#163D3A');
  plot.addColorStop(1, '#2F6850');
  pen.fillStyle = plot;
  pen.fill();
  pen.strokeStyle = '#DBF477';
  pen.lineWidth = h * 0.006;
  for (const f of [0.3, 0.66, 0.84, 1]) {
    circle(pen, cx, cy, r * f);
    pen.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    const a = i / 8 * TAU + Math.PI / 16;
    stroke(pen, [[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]]);
  }
  for (let i = 0; i < 32; i += 1) {
    const a = i / 32 * TAU;
    stroke(pen, [0.96, 1].map((f) => [cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f]));
  }
  for (const [u, v, size, exit, edge] of [
    [0.16, 0.24, 0.048, 0, 0.05], [0.83, 0.22, 0.047, 1, 0.04],
    [0.22, 0.82, 0.026, 0, 0.94], [0.8, 0.84, 0.025, 1, 0.97],
    [0.12, 0.7, 0.013, 0, 0.52], [0.91, 0.64, 0.013, 1, 0.49],
  ]) {
    const x = w * u;
    const y = h * v;
    stroke(pen, [[w * exit, h * edge], [x + (exit - u) * 0.35 * w, y], [x, y]]);
    circle(pen, x, y, h * size);
    pen.fillStyle = '#4DEA9B';
    pen.fill();
    pen.stroke();
  }
  const contact = pen.createRadialGradient(cx - r * 0.47, cy - r * 0.23, 0, cx - r * 0.47, cy - r * 0.23, r * 0.17);
  contact.addColorStop(0, '#E3FFDF');
  contact.addColorStop(0.27, '#93FCD6');
  contact.addColorStop(1, 'rgba(87,255,194,0)');
  circle(pen, cx - r * 0.47, cy - r * 0.23, r * 0.17);
  pen.fillStyle = contact;
  pen.fill();
  pen.restore();
}

///////////////
// Materials and common fittings
///////////////

function paints() {
  const blinking = new Map();
  const shaded = (color, emissive, side) => cel(color, { emissive, side });
  const behind = THREE.BackSide;
  const dim = new THREE.Color('#172734');
  const face = canvasTex(64, 64, (pen, w, h) => {
    const radius = w * 0.475;
    const shade = pen.createRadialGradient(w * 0.39, h * 0.35, 0, w / 2, h / 2, radius);
    shade.addColorStop(0, '#FFFFFF');
    shade.addColorStop(0.69, '#E4E4E4');
    shade.addColorStop(0.74, '#ADADAD');
    shade.addColorStop(0.76, '#454545');
    shade.addColorStop(0.91, '#383838');
    shade.addColorStop(1, '#828282');
    circle(pen, w / 2, h / 2, radius);
    pen.fillStyle = shade;
    pen.fill();
  });
  const M = {
    desk: shaded('#30596B', '#101E29', behind),
    deckPlate: shaded('#417183', '#101F2B'),
    plate: shaded('#284B60', '#0D1925'),
    lightEdge: shaded('#518CA3', '#112635'),
    fascia: shaded('#254761', '#0B1928', behind),
    rim: shaded('#457A91', '#102837', behind),
    kick: shaded('#162B40', '#0A131E', behind),
    body: shaded('#263F54', '#0B1420'),
    dark: shaded('#1B3041', '#0A1520'),
    black: shaded('#233344', '#0A121D'),
    metal: shaded('#718C9D', '#192535'),
    chrome: shaded('#B1C7C7', '#23363C'),
    line: lit('#132D48'),
    teal: shaded('#367C84', '#102D36'),
    rib: shaded('#3F8139', '#173617'),
    lime: shaded('#85CC56', '#27401C'),
    glass: cel('#B5EF62', { emissive: '#356E26', opacity: 0.35 }),
    radarGlass: cel('#79E984', { emissive: '#157847', opacity: 0.46 }),
    orange: shaded('#F58438', '#5B240F'),
    red: shaded('#F53C25', '#4D1712'),
    burst: lit('#EFFF64'),
    square: lit('#568EED'),
    bar: lit('#ABD96F'),
    sweep: lit('#D2F67A'),
    lamp(color, phase = 0, inset = false) {
      const key = `${color}|${phase}|${inset}`;
      if (!blinking.has(key)) {
        const on = new THREE.Color(color);
        const material = inset ? new THREE.MeshBasicMaterial({ map: face, color, alphaTest: 0.47, fog: false, toneMapped: false }) : lit(color);
        blinking.set(key, { material, on, off: on.clone().lerp(dim, 0.52), phase, seed: hash(blinking.size + 1) });
      }
      return blinking.get(key).material;
    },
  };
  M.glass.depthWrite = false;
  M.radarGlass.depthWrite = false;
  return { M, blinking };
}

function lamp(k, base, radius, color, phase = 0) {
  const { B, M } = k;
  if (radius < 0.031) {
    const width = radius * 2.71;
    B.add(lens(width), M.lamp(color, phase, true), base);
    return;
  }
  B.add(turned([[radius * 1.31, 0, 1, 0.3], [radius * 1.2, 0.011, 0.7, 0.7], [radius * 0.97, 0.014, 0, 1]], 20), M.dark, base);
  B.add(cap(radius, 0.58, 3), M.lamp(color, phase), at(base, 0, 0.012, 0));
  const fleck = new THREE.CircleGeometry(radius * 0.29, 10).rotateX(FLAT + 0.39);
  B.add(fleck, M.lamp(color === PAL.magenta ? '#FFC0EF' : '#FFF0C9', phase),
    at(base, -radius * 0.24, radius * 0.54 + 0.012, radius * 0.06));
}

function dots(k, base, colors, step, radius = 0.022) {
  colors.forEach((color, i) => lamp(k, at(base, (i - (colors.length - 1) / 2) * step, 0, 0), radius, color, i % 3));
}

function tiles(k, base, colors, step, width = 0.058) {
  colors.forEach((color, i) => {
    const x = (i - (colors.length - 1) / 2) * step;
    k.B.add(block(width + 0.016, 0.02, 0.064), k.M.dark, at(base, x, 0.007, 0));
    k.B.add(block(width, 0.013, 0.046, { corner: 0.008, roll: 0.004 }), k.M.lamp(color, i % 3), at(base, x, 0.021, 0));
    k.B.add(new THREE.BoxGeometry(width * 0.68, 0.003, 0.008), k.M.chrome, at(base, x, 0.029, -0.011));
  });
}

function strip(k, base, w, h, lift = 0) {
  const { B, M, zone, screens } = k;
  const slope = Math.atan2(lift, h + 0.075);
  const face = at(base, 0, 0.027 + lift / 2, 0, FLAT + slope);
  B.add(wedge(w + 0.09, h + 0.075, 0.023, 0.023 + lift), M.lightEdge, base);
  B.add(panel(w + 0.05, h + 0.045, 0.012), M.dark, face);
  B.add(lip(w, h), M.dark, at(face, 0, 0, 0.007));
  mesh(zone, plane(w, h), screens.strip, at(face, 0, 0, 0.007));
}

// The paint follows the curve of the glass with its face toward the viewer.
function domeRib(radius, offset) {
  const segments = 20;
  const points = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = Math.PI * i / segments;
    for (const edge of [offset - 0.027, offset + 0.027]) {
      const span = radius * Math.sqrt(1 - edge * edge) * 1.024;
      points.push(radius * edge, span * 0.68 * Math.sin(a), span * Math.cos(a));
    }
    if (i) {
      const j = i * 2;
      indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function dome(k, base, r, colors, wing = false) {
  const { B, M, zone } = k;
  const rim = r * 1.16;
  const height = r * 0.1 + 0.056;
  B.add(drum(rim, r * 1.25, height, 0.005), M.dark, at(base, 0, height / 2, 0));
  B.add(drum(r * 1.035, rim, 0.024), M.lightEdge, at(base, 0, height, 0));
  B.add(cap(r * 0.97, 0.56, 4), M.lime, at(base, 0, height, 0));
  B.add(cap(r, 0.68), M.glass, at(base, 0, height + 0.01, 0));
  for (const offset of [-0.42, 0, 0.42]) B.add(domeRib(r, offset), M.rib, at(base, 0, height + 0.01, 0));
  colors.forEach((color, i) => {
    const a = -1.12 + i * 2.24 / (colors.length - 1);
    const out = r * 1.206;                                 // on the collar's sloping side
    lamp(k, at(base, out * Math.sin(a), height * 0.47, out * Math.cos(a), Math.PI / 2 - Math.atan2(r * 0.09, height), a), r * 0.077, color, i % 3);
  });
  const marker = place(zone, new THREE.Object3D(), at(base, 0, height, 0), 'dodgers-dome');
  marker.userData.wing = wing;
}

function crossDome(k, base, r) {
  const { B, M } = k;
  const lean = at(base, 0, 0.041, 0, 0.39);
  B.add(drum(r * 1.16, r * 1.27, 0.063, 0.005), M.dark, lean);
  B.add(drum(r * 1.08, r * 1.18, 0.022), M.lightEdge, at(lean, 0, 0.038, 0));
  B.add(cap(r, 0.53), M.orange, at(lean, 0, 0.047, 0));
  for (const a of [0, Math.PI / 2]) {
    const seam = new THREE.TorusGeometry(r * 1.01, r * 0.047, 5, 18, Math.PI).scale(1, 0.53, 1).rotateY(a);
    B.add(seam, M.line, at(lean, 0, 0.047, 0));
  }
}

function scope(k, base, r) {
  const { B, M, zone, screens, parts } = k;
  const face = at(base, 0, r * 0.58, 0, FLAT + 0.48);
  B.add(drum(r * 1.18, r * 1.26, 0.041).rotateX(Math.PI / 2), M.teal, at(face, 0, 0, -0.023));
  B.add(drum(r * 1.04, r * 1.1, 0.015).rotateX(Math.PI / 2), M.dark, at(face, 0, 0, -0.003));
  const dial = holder(zone, at(face, 0, 0, 0.006), 'dodgers-crosshair').userData.inner;
  dial.add(new THREE.Mesh(new THREE.CircleGeometry(r, 48), screens.cross));
  dial.userData = { rest: () => 0, way: -1 };
  parts.dials.push(dial);
}

function redDome(k, base, r) {
  k.B.add(drum(r * 1.12, r * 1.22, 0.03), k.M.dark, at(base, 0, 0.015, 0));
  k.B.add(cap(r, 0.78), k.M.red, at(base, 0, 0.03, 0));
  k.B.add(cap(r * 0.4, 0.3), k.M.lamp('#FF9472'), at(base, -r * 0.29, r * 0.66 + 0.03, r * 0.07));
}

function rockers(k, base, count, width = 0.125) {
  const { B, M } = k;
  for (let i = 0; i < count; i += 1) {
    const foot = at(base, (i - (count - 1) / 2) * (width + 0.022), 0, 0);
    B.add(block(width + 0.012, 0.012, 0.18), M.line, foot);
    B.add(wedge(width, 0.153, 0.018, 0.041), M.deckPlate, foot);
    B.add(block(width * 0.68, 0.006, 0.012), M.lightEdge, at(foot, 0, 0.043, -0.066));
  }
}

function lever(k, base, name) {
  const { B, M, zone, screens } = k;
  B.add(slab(0.34, 0.053, 0.48), M.lightEdge, base);
  B.add(block(0.23, 0.009, 0.33), M.black, at(base, 0, 0.053, -0.047));
  B.add(block(0.088, 0.008, 0.25), M.line, at(base, 0, 0.057, -0.053));
  mesh(zone, plane(0.20, 0.063), screens[name], at(base, 0, 0.056, 0.156, FLAT));
  const knob = holder(zone, at(base, 0, 0.061, -0.04), `dodgers-lever-${name}`);
  const handle = batch();
  handle.add(drum(0.021, 0.028, 0.27, 0), M.metal, at(IDENTITY, 0, 0.135, 0));
  const grip = new THREE.Shape();
  grip.moveTo(-0.133, -0.04);
  grip.lineTo(0.133, -0.04);
  grip.quadraticCurveTo(0.16, -0.04, 0.16, 0);
  grip.quadraticCurveTo(0.16, 0.04, 0.133, 0.04);
  grip.lineTo(-0.133, 0.04);
  grip.quadraticCurveTo(-0.16, 0.04, -0.16, 0);
  grip.quadraticCurveTo(-0.16, -0.04, -0.133, -0.04);
  const hole = new THREE.Path();
  hole.moveTo(-0.109, -0.017);
  hole.lineTo(-0.109, 0.017);
  hole.lineTo(0.109, 0.017);
  hole.lineTo(0.109, -0.017);
  hole.closePath();
  grip.holes.push(hole);
  const ease = { bevelThickness: 0.007, bevelSize: 0.007, bevelOffset: -0.007, bevelSegments: 2 };
  handle.add(smoothed(new THREE.ExtrudeGeometry(grip, { depth: 0.013, curveSegments: 5, ...ease }), 0.9), M.black, at(IDENTITY, 0, 0.287, -0.003));
  handle.add(bar(0.25, 0.009, 0.018), M.metal, at(IDENTITY, 0, 0.323, 0.003));
  handle.into(knob.userData.inner);
  knob.userData.inner.rotation.x = REST;
  target(knob, 0.37, 0.37, 0.38);
  return knob;
}

function dial(k, base) {
  const { B, M, zone, screens, parts } = k;
  B.add(wedge(0.56, 0.36, 0.047, 0.26), M.lightEdge, base);
  const face = at(base, 0, 0.161, 0, FLAT + Math.atan2(0.213, 0.36));
  B.add(panel(0.53, 0.382, 0.019), M.dark, face);
  B.add(lip(0.474, 0.33), M.dark, at(face, 0, 0, 0.011));
  mesh(zone, plane(0.474, 0.33), screens.dial, at(face, 0, 0, 0.011), 'dodgers-dial-face');
  const needle = holder(zone, at(face, -0.0664, 0, 0.016), 'dodgers-dial-needle').userData.inner;
  needle.add(new THREE.Mesh(panel(0.011, 0.105, 0.004).translate(0, 0.048, 0), M.line));
  needle.add(new THREE.Mesh(new THREE.CircleGeometry(0.017, 20), M.line));
  needle.userData = { rest: (t) => 0.6 + 0.35 * Math.sin(t * 0.7), way: 1 };
  parts.dials.push(needle);
  const meter = holder(zone, at(face, 0.157, -0.115, 0.015)).userData.inner;
  meter.add(new THREE.Mesh(plane(0.029, 0.23).translate(0, 0.115, 0), M.bar));
  meter.userData.at = 0;
  parts.meters.push(meter);
}

function stick(k, base, height, lean) {
  const { B, M } = k;
  B.add(drum(0.045, 0.071, 0.027), M.dark, at(base, 0, 0.014, 0));
  B.add(drum(0.04, 0.052, 0.013), M.metal, at(base, 0, 0.028, 0));
  const grip = at(base, 0, 0.033, 0, lean);
  B.add(drum(0.027, 0.031, height, 0), M.black, at(grip, 0, height / 2, 0));
  B.add(cap(0.027, 0.8), M.black, at(grip, 0, height, 0));
  B.add(panel(0.014, height * 0.65, 0.005), M.metal, at(grip, -0.013, height * 0.54, 0.024));
}

function grid(k, base, w = 0.76, h = 0.30) {
  const { B, M, zone, screens } = k;
  const face = at(base, 0, 0.042, 0.119, FLAT + 0.17);
  B.add(wedge(w + 0.095, h + 0.064, 0.012, 0.06), M.lightEdge, at(base, 0, 0, 0.119));
  B.add(panel(w + 0.044, h + 0.037, 0.016), M.dark, face);
  B.add(lip(w, h), M.dark, at(face, 0, 0, 0.01));
  mesh(zone, plane(w, h), screens.grid, at(face, 0, 0, 0.01), 'dodgers-console-grid');
  const housing = at(base, 0, 0, -0.14);
  B.add(wedge(w * 0.64, 0.29, 0.061, 0.15), M.deckPlate, housing);
  B.add(wedge(w * 0.55, 0.22, 0.02, 0.086), M.dark, at(housing, 0, 0.075, -0.015));
  for (const side of [-1, 1]) stick(k, at(housing, side * 0.115, 0.137, -0.036), 0.203, -0.32);
}

function cylinders(k, base) {
  const { B, M } = k;
  B.add(slab(0.38, 0.035, 0.22), M.dark, base);
  B.add(roller(0.065, 0.34).rotateZ(Math.PI / 2), M.teal, at(base, 0, 0.082, 0));
  for (const x of [-0.145, 0.145]) B.add(roller(0.072, 0.022).rotateZ(Math.PI / 2), M.metal, at(base, x, 0.082, 0));
  for (const x of [-0.104, 0, 0.104]) {
    B.add(drum(0.009, 0.012, 0.065), M.chrome, at(base, x, 0.158, 0));
    B.add(drum(0.024, 0.026, 0.04), M.black, at(base, x, 0.196, 0));
    B.add(drum(0.018, 0.022, 0.009), M.metal, at(base, x, 0.219, 0));
  }
}

function tPosts(k, base) {
  const { B, M } = k;
  B.add(slab(0.37, 0.036, 0.26), M.dark, base);
  for (const x of [-0.092, 0.092]) {
    const foot = at(base, x, 0.034, 0);
    B.add(block(0.065, 0.012, 0.156), M.lightEdge, foot);
    B.add(block(0.026, 0.008, 0.128), M.line, at(foot, 0, 0.008, 0));
    B.add(rod([0, 0.007, 0], [0, 0.112, -0.026], 0.018), M.chrome, foot);
    B.add(roller(0.024, 0.135).rotateZ(Math.PI / 2), M.metal, at(foot, 0, 0.123, -0.026));
    B.add(bar(0.086, 0.009, 0.009), M.chrome, at(foot, 0, 0.144, -0.024));
  }
}

function drawLabel(words, fill, back) {
  return (pen, w, h) => {
    display(pen, w, h, back, '#162D3F');
    pen.font = fitFont(pen, words, Math.floor(w * 0.82), Math.floor(h * 0.65), HAND, 800);
    pen.fillStyle = fill;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(words, w / 2, h * 0.52);
  };
}

function drawPennant(pen, w, h, reverse = false) {
  pen.save();
  if (reverse) {
    pen.translate(w, 0);
    pen.scale(-1, 1);
  }
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(w, h * 0.51);
  pen.lineTo(0, h);
  pen.closePath();
  pen.clip();
  display(pen, w, h, '#4BCDD9', '#1B578A');
  pen.strokeStyle = '#FFF0AA';
  pen.lineWidth = h * 0.07;
  pen.stroke();
  const x = w * 0.22;
  const y = h * 0.5;
  const r = h * 0.27;
  circle(pen, x, y, r);
  pen.fillStyle = '#175886';
  pen.fill();
  pen.strokeStyle = '#EBE9AC';
  pen.lineWidth = h * 0.048;
  pen.stroke();
  pen.fillStyle = '#9CD66F';
  for (const land of [
    [[-0.7, -0.43], [-0.37, -0.65], [-0.27, -0.31], [0, -0.2], [-0.24, 0.1], [-0.19, 0.49], [-0.45, 0.16], [-0.52, -0.12]],
    [[0.21, -0.54], [0.56, -0.55], [0.69, -0.27], [0.35, -0.1], [0.43, 0.22], [0.12, 0.58], [0.04, 0.18], [0.16, -0.07]],
  ]) {
    pen.beginPath();
    pen.moveTo(x + land[0][0] * r, y + land[0][1] * r);
    for (const [a, b] of land.slice(1)) pen.lineTo(x + a * r, y + b * r);
    pen.fill();
  }
  pen.restore();
  pen.font = fitFont(pen, 'EARTH', Math.floor(w * 0.39), Math.floor(h * 0.23), HAND, 800);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#FFF4BE';
  pen.fillText('EARTH', w * (reverse ? 0.42 : 0.58), h * 0.51);
}

function redButton(k, base) {
  const { B, M, zone, parts } = k;
  B.add(slab(0.185, 0.035, 0.185), M.dark, base);
  B.add(drum(0.068, 0.075, 0.018), M.metal, at(base, 0, 0.038, 0));
  const button = holder(zone, at(base, 0, 0.048, 0), 'dodgers-red-button');
  const capMesh = batch();
  capMesh.add(drum(0.058, 0.062, 0.024, 0), M.red, at(IDENTITY, 0, 0.013, 0));
  capMesh.add(cap(0.058, 0.6), M.red, at(IDENTITY, 0, 0.025, 0));
  capMesh.add(cap(0.022, 0.21), M.lamp('#FFD497'), at(IDENTITY, -0.017, 0.057, 0.006));
  capMesh.into(button.userData.inner);
  target(button, 0.18, 0.15, 0.19, 0, 0.04);
  parts.button = button.userData.inner;

  const socket = at(base, 0.22, 0, -0.073);
  B.add(drum(0.048, 0.071, 0.035), M.teal, at(socket, 0, 0.018, 0));
  B.add(drum(0.021, 0.027, 0.008), M.line, at(socket, 0, 0.037, 0));
  const flag = place(zone, new THREE.Group(), at(socket, 0, 0.039, 0, -LEAN), 'dodgers-earth-pennant');
  flag.visible = false;
  const mast = batch();
  mast.add(drum(0.012, 0.019, 0.45, 0), M.chrome, at(IDENTITY, 0, 0.225, 0));
  mast.add(new THREE.SphereGeometry(0.025, 16, 10), M.orange, at(IDENTITY, 0, 0.452, 0));
  mast.into(flag);
  const art = picture(drawPennant, 0.49, 0.24, { alphaTest: 0.45 });
  mesh(flag, plane(0.49, 0.24), art, at(IDENTITY, 0.252, 0.315, 0.002));
  const back = picture((pen, w, h) => drawPennant(pen, w, h, true), 0.49, 0.24, { alphaTest: 0.45 });
  mesh(flag, plane(0.49, 0.24).rotateY(Math.PI), back, at(IDENTITY, 0.252, 0.315, -0.002));
  parts.pennant = flag;
}

///////////////
// The arc and banks
///////////////

function band(k, start, end, segments, r0, y0, r1, y1, material) {
  const face = new THREE.CylinderGeometry(r1, r0, y1 - y0, segments, 1, true, start, end - start);
  k.B.add(face.translate(0, (y0 + y1) / 2, 0), material);
}

// The desk's inner edge, rolled over from the desk's slope to the upright face below it.
function nose(k, front, back, low, high) {
  const steps = 4;
  for (let i = 0; i < steps; i += 1) {
    const [under, over] = [i, i + 1].map((step) => step / steps * (Math.PI / 2 - LEAN));
    const row = (a) => [back - (back - front) * (Math.cos(a) - Math.sin(LEAN)) / (1 - Math.sin(LEAN)), low + (high - low) * Math.sin(a) / Math.cos(LEAN)];
    const [[r0, y0], [r1, y1]] = [row(under), row(over)];
    const face = new THREE.CylinderGeometry(r1, r0, y1 - y0, 96, 1, true, -ARC, 2 * ARC).translate(0, (y0 + y1) / 2, 0);
    // Drawn from inside the ring, so its normals point away from the room.
    const { position, normal } = face.attributes;
    for (let j = 0; j < position.count; j += 1) {
      const a = position.getY(j) > (y0 + y1) / 2 ? over : under;
      const [x, z] = [position.getX(j), position.getZ(j)];
      const long = Math.hypot(x, z);
      normal.setXYZ(j, x / long * Math.cos(a), -Math.sin(a), z / long * Math.cos(a));
    }
    k.B.add(face, k.M.rim);
  }
}

function shell(k) {
  const { B, M } = k;
  const rim = INNER - 0.036;
  const toe = INNER + 0.18;
  band(k, -ARC, ARC, 96, INNER, LIP, OUTER, TOP, M.desk);
  nose(k, rim, INNER, LIP - 0.041, LIP);
  band(k, -ARC, ARC, 96, rim, TRIM_TOP, rim, LIP - 0.041, M.fascia);
  band(k, -ARC, ARC, 96, rim, KICK - 0.018, rim, TRIM_TOP, M.rim);
  band(k, -ARC, ARC, 96, toe, 0, toe, KICK, M.kick);
  const soffit = new THREE.RingGeometry(rim, toe, 96, 1, Math.PI / 2 - ARC, 2 * ARC).rotateX(Math.PI / 2);
  B.add(soffit.translate(0, KICK, 0), M.dark);
  for (const side of [-1, 1]) {
    const end = prism([[0, 0], [DEPTH, 0], [DEPTH, TOP], [0, LIP]], 0.04, 0.008).rotateY(Math.PI / 2);
    B.add(end, M.body, frame(side * ARC, INNER, 0));
  }

  for (let i = 0; i <= 16; i += 1) {
    const bearing = -ARC + 2 * ARC * i / 16;
    B.add(block(0.016, 0.011, DEPTH * 0.96), M.line, onDesk(bearing));
    B.add(panel(0.013, LIP - TRIM_TOP - 0.045, 0.014), M.line, frame(bearing, rim - 0.008, (LIP + TRIM_TOP - 0.041) / 2));
    B.add(panel(0.105, KICK, 0.045, { roll: 0.008 }), M.deckPlate, frame(bearing, toe - 0.023, KICK / 2));
  }
}

function fascia(k) {
  const { B, M } = k;
  const banks = [
    [-1.8, [PAL.magenta, PAL.magenta, PAL.magenta, PAL.magenta, PAL.magenta]],
    [-1.4, [PAL.magenta, PAL.pinkLight, PAL.magenta, PAL.magenta, PAL.pinkLight]],
    [-1, [PAL.orange, PAL.red, PAL.green, PAL.green]],
    [-0.6, [PAL.red, PAL.orange, PAL.red, PAL.green]],
    [-0.2, [PAL.green, PAL.green, PAL.orange, PAL.red]],
    [0.2, [PAL.red, PAL.orange, PAL.green, PAL.green]],
    [0.6, [PAL.green, PAL.green, PAL.red, PAL.red]],
    [1, [PAL.pinkLight, PAL.magenta, PAL.pinkLight, PAL.orange]],
    [1.4, [PAL.red, PAL.orange, PAL.pinkLight, PAL.pinkLight]],
    [1.8, [PAL.pinkLight, PAL.pinkLight, PAL.magenta, PAL.pinkLight, PAL.pinkLight]],
  ];
  for (const [bearing, colors] of banks) {
    const face = frame(bearing, INNER - 0.093, LIP - 0.146);
    B.add(moulded(0.94, 0.047, 0.17, { taper: 0.9, corner: 0.014, roll: 0.005 }), M.dark, at(face, 0, 0, 0, Math.PI / 2));
    B.add(panel(0.83, 0.014, 0.019, { corner: 0.0069 }), M.lightEdge, at(face, 0, 0.068, 0.043));
    dots(k, at(face, 0, 0, 0.048, Math.PI / 2), colors, 0.149, Math.abs(bearing) >= 1.4 ? 0.047 : 0.028);
    for (const side of [-1, 1]) {
      B.add(screw(0.013), M.metal, at(face, side * 0.386, -0.007, 0.047, Math.PI / 2));
    }
  }
}

function bank(k, bearing, width, depth = 0.75, offset = 0.43) {
  const { B, M } = k;
  const surface = onDesk(bearing, offset);
  B.add(slab(width, 0.048, depth, 0.96), M.deckPlate, surface);
  B.add(block(width * 0.96 - 0.025, 0.008, depth * 0.96 - 0.025), M.plate, at(surface, 0, 0.049, 0));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      B.add(screw(0.01), M.metal, at(surface, x * (width / 2 - 0.037), 0.053, z * (depth / 2 - 0.035)));
    }
  }
  return at(surface, 0, 0.055, 0);
}

function central(k) {
  const center = bank(k, 0, 0.88);
  dial(k, at(center, 0, 0, -0.117));
  strip(k, at(center, 0, 0, 0.176), 0.215, 0.078);
  dots(k, at(center, 0, 0, 0.29), [PAL.amber, PAL.red, PAL.amber, PAL.red, PAL.amber], 0.096);
  for (const side of [-1, 1]) {
    const cross = bank(k, side * 0.205, 0.86);
    crossDome(k, at(cross, side * 0.1, 0, -0.102), 0.167);
    strip(k, at(cross, -side * 0.04, 0, 0.175), 0.31, 0.077);
    redDome(k, at(cross, side * 0.29, 0, 0.147), 0.043);
    tiles(k, at(cross, -side * 0.27, 0, -0.087), [PAL.green, PAL.amber], 0.082, 0.059);
  }

  const port = bank(k, 0.42, 0.92);
  const starboard = bank(k, -0.42, 0.92);
  k.parts.levers.depart = lever(k, at(port, 0.1, 0, -0.022), 'depart');
  k.parts.levers.home = lever(k, at(starboard, -0.145, 0, -0.022), 'home');
  redButton(k, at(port, -0.215, 0, 0.155));
  tiles(k, at(port, -0.255, 0, -0.197), [PAL.amber, PAL.red, PAL.orange], 0.083);
  rockers(k, at(starboard, 0.228, 0, -0.108), 2, 0.102);
  dots(k, at(starboard, 0.235, 0, 0.067), ['#A585F0', PAL.pinkLight, PAL.green], 0.086);
  dots(k, at(starboard, 0.235, 0, 0.209), [PAL.green, PAL.green, PAL.amber], 0.086);

  for (const side of [-1, 1]) {
    const base = bank(k, side * 0.65, 1.06);
    dome(k, at(base, side * 0.063, 0, -0.075), 0.243, [PAL.red, PAL.amber, PAL.orange, PAL.red, PAL.amber]);
    tiles(k, at(base, -side * 0.326, 0, 0.098), [PAL.orange, PAL.red], 0.074);
    k.B.add(block(0.86, 0.058, 0.074), k.M.dark, at(base, 0, 0.017, 0.289));
    dots(k, at(base, 0, 0.018, 0.328, Math.PI / 2), [PAL.red, PAL.green, PAL.green, PAL.amber, PAL.green, PAL.red], 0.123, 0.022);
  }
}

function portBanks(k) {
  const meters = bank(k, 0.875, 0.94);
  strip(k, at(meters, -0.15, 0, -0.095), 0.39, 0.117, 0.22);
  redDome(k, at(meters, 0.253, 0, -0.122), 0.057);
  stick(k, at(meters, 0.106, 0, 0.156), 0.083, 0.30);
  dots(k, at(meters, -0.17, 0, 0.232), [PAL.pinkLight, PAL.pinkLight, PAL.pinkLight], 0.106, 0.026);
  dots(k, at(meters, 0.266, 0, 0.249), [PAL.red, PAL.amber], 0.088);

  const gridBank = bank(k, 1.1, 1.02);
  grid(k, gridBank);
  for (const side of [-1, 1]) {
    k.B.add(block(0.021, 0.012, 0.23), k.M.line, at(gridBank, side * 0.417, 0.012, -0.153));
    lamp(k, at(gridBank, side * 0.409, 0, -0.023), 0.019, PAL.pinkLight);
  }

  const tail = bank(k, 1.838, 0.60, 0.71);
  rockers(k, at(tail, 0, 0, -0.181), 3, 0.126);
  strip(k, at(tail, 0, 0, 0.004), 0.39, 0.101, 0.058);
  dots(k, at(tail, 0, 0, 0.235), [PAL.pinkLight, PAL.orange, PAL.red, PAL.magenta], 0.105, 0.02);
}

function starboardBanks(k) {
  const meters = bank(k, -0.885, 0.96);
  strip(k, at(meters, -0.066, 0, -0.154), 0.54, 0.104, 0.22);
  tiles(k, at(meters, 0.033, 0, 0.074), [PAL.red, PAL.red, PAL.orange], 0.196, 0.131);
  dots(k, at(meters, 0, 0, 0.244), [PAL.green, PAL.orange, PAL.red, PAL.red, PAL.amber], 0.143);

  const hardware = bank(k, -1.105, 0.96);
  tPosts(k, at(hardware, 0.234, 0, -0.082));
  cylinders(k, at(hardware, -0.207, 0, -0.124));
  dots(k, at(hardware, -0.214, 0, 0.184), [PAL.red, PAL.red, PAL.red], 0.085);
  tiles(k, at(hardware, 0.22, 0, 0.237), [PAL.green, PAL.green, PAL.amber], 0.08);

  const screens = bank(k, -1.325, 0.955);
  scope(k, at(screens, -0.252, 0, -0.045), 0.144);
  scope(k, at(screens, 0.146, 0, -0.045), 0.144);
  tiles(k, at(screens, -0.08, 0, 0.209), [PAL.red, PAL.orange, PAL.red, PAL.amber, PAL.orange, PAL.red], 0.108, 0.076);
  dots(k, at(screens, 0.2, 0, -0.296), [PAL.pinkLight, PAL.green, PAL.green], 0.085);

  const tail = bank(k, -1.565, 1.06);
  strip(k, at(tail, -0.202, 0, -0.11), 0.37, 0.13, 0.145);
  rockers(k, at(tail, 0.259, 0, -0.091), 2, 0.105);
  dots(k, at(tail, 0, 0, 0.196), [PAL.red, PAL.orange, PAL.pinkLight, PAL.red, PAL.amber, PAL.red], 0.136);
  const end = bank(k, -1.8, 0.86, 0.71);
  dome(k, at(end, 0.075, 0, -0.078), 0.191, [PAL.red, PAL.red, PAL.orange]);
  tiles(k, at(end, -0.279, 0, 0.034), [PAL.magenta, PAL.red], 0.078);
  dots(k, at(end, 0, 0, 0.244), [PAL.green, PAL.green, PAL.orange, PAL.red], 0.111, 0.02);
}

function wing(k, side) {
  const { B, M } = k;
  const { from, to, sill } = BRIDGE.bays;
  const base = frame(side * (from + to) / 2, INNER + 0.08, sill);
  const mid = at(base, 0, -0.089, -0.332);
  B.add(slab(1.41, 0.105, 0.73, 0.91), M.body, mid);
  B.add(slab(1.35, 0.051, 0.68, 0.9), M.deckPlate, at(mid, 0, 0.097, 0));
  B.add(block(1.19, 0.011, 0.569), M.plate, at(mid, 0, 0.152, 0));
  B.add(slab(0.83, sill - 0.108, 0.37, 0.71), M.dark, at(mid, 0, -sill + 0.089, -0.035));
  B.add(block(0.76, 0.07, 0.414), M.body, at(mid, 0, -sill + 0.128, -0.035));
  B.add(bar(1.229, 0.037, 0.047), M.lightEdge, at(base, 0, -0.042, 0.027));
  const desk = at(mid, 0, 0.159, 0);
  const dot = side > 0 ? PAL.pinkLight : PAL.green;
  dome(k, at(desk, side * 0.267, 0, -0.072), 0.17, [dot, PAL.orange, dot, PAL.red], true);
  const switchBase = at(desk, side * -0.337, 0, -0.08);
  crossDome(k, switchBase, 0.101);
  strip(k, at(desk, side * -0.03, 0, 0.177), 0.275, 0.067);
  tiles(k, at(desk, side * 0.415, 0, 0.168), [PAL.red, PAL.orange], 0.064, 0.044);
  for (const x of [-1, 1]) B.add(panel(0.038, 0.68, 0.029), M.deckPlate, at(mid, x * 0.244, -0.48, 0.161));
  dots(k, at(base, 0, -0.091, 0.028, Math.PI / 2), [dot, dot, dot, PAL.red, PAL.orange], 0.156, 0.034);
}

///////////////
// The scanner
///////////////

function triangle(size) {
  return new THREE.Shape([new THREE.Vector2(0, size * 0.65), new THREE.Vector2(-size / 2, -size * 0.35), new THREE.Vector2(size / 2, -size * 0.35)]);
}

function radarDome(k, base) {
  const { B, M, zone, parts } = k;
  const r = 0.264;
  B.add(slab(0.59, 0.076, 0.49, 0.95), M.dark, base);
  B.add(drum(r * 1.02, r * 1.11, 0.042), M.teal, at(base, 0, 0.093, 0));
  B.add(drum(r * 0.94, r * 1.006, 0.013), M.rib, at(base, 0, 0.116, 0));
  B.add(drum(0.057, 0.092, 0.054), M.dark, at(base, 0, 0.141, 0));
  B.add(drum(0.057, 0.068, 0.018), M.lightEdge, at(base, 0, 0.174, 0));
  B.add(rod([0, 0.18, 0], [0, 0.225, 0], 0.008), M.burst, base);
  B.add(cap(r, 0.85), M.radarGlass, at(base, 0, 0.119, 0));
  const rim = new THREE.TorusGeometry(r * 0.998, 0.007, 6, 40).rotateX(FLAT);
  B.add(rim, M.lamp('#97D965'), at(base, 0, 0.126, 0));

  const stripFace = at(base, 0, 0.034, 0.251, -0.25);
  B.add(panel(0.412, 0.113, 0.026), M.black, stripFace);
  for (const side of [-1, 1]) {
    const indicator = new THREE.ShapeGeometry(triangle(0.064)).rotateZ(side * Math.PI / 2);
    B.add(indicator, M.lamp('#F542B8'), at(stripFace, side * 0.144, 0.001, 0.014));
  }
  B.add(panel(0.072, 0.034, 0.007), M.square, at(stripFace, 0, 0.002, 0.016));

  const spinner = holder(zone, at(base, 0, 0.224, 0), 'dodgers-starburst').userData.inner;
  const star = batch();
  star.add(new THREE.SphereGeometry(0.031, 16, 10), M.burst);
  for (const [x, y, z] of [
    [-0.17, 0.009, 0.001], [0.17, 0.009, 0.001], [-0.142, -0.073, 0.027],
    [0.142, -0.073, 0.027], [-0.095, 0.069, -0.01], [0.095, 0.069, -0.01],
  ]) {
    star.add(rod([0, 0, 0], [x, y, z], 0.005), M.burst);
    star.add(new THREE.SphereGeometry(0.014, 10, 6), M.burst, at(IDENTITY, x, y, z));
  }
  star.into(spinner);
  parts.burst = spinner;

  const radar = place(zone, new THREE.Group(), at(base, 0, 0.165, 0), 'dodgers-radar');
  target(radar, 0.55, 0.33, 0.49, 0, 0.006);
}

function grille(k, base) {
  const { B, M } = k;
  B.add(wedge(0.208, 0.389, 0.035, 0.164), M.teal, base);
  const face = at(base, 0, 0.112, 0, FLAT + Math.atan2(0.129, 0.389));
  B.add(panel(0.16, 0.166, 0.021), M.dark, at(face, 0, 0.069, 0.006));
  for (let i = 0; i < 5; i += 1) {
    B.add(panel(0.13, 0.009, 0.009), M.metal, at(face, 0, 0.02 + i * 0.023, 0.019));
  }
  B.add(panel(0.147, 0.06, 0.011), M.lamp(PAL.red), at(face, 0, -0.09, 0.013));
  B.add(panel(0.116, 0.012, 0.004), M.lamp('#FF946A'), at(face, 0, -0.072, 0.02));
}

function rounded(w, h, r) {
  const x = w / 2;
  const y = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

function bezel(k, face, w, h) {
  const { B, zone } = k;
  B.add(panel(w + 0.12, h + 0.103, 0.026, { corner: 0.062, roll: 0.012 }), k.M.teal, at(face, 0, 0, -0.024));
  B.add(new THREE.ShapeGeometry(rounded(w + 0.066, h + 0.066, 0.062), 10), lit('#315F61'), at(face, 0, 0, -0.008));
  B.add(new THREE.ShapeGeometry(rounded(w + 0.028, h + 0.027, 0.052), 10), lit('#2D765F'), at(face, 0, 0, -0.005));
  const glow = picture((pen, cw, ch) => {
    pen.strokeStyle = '#39EFAC';
    pen.shadowColor = '#2CFFAD';
    pen.shadowBlur = ch * 0.115;
    pen.lineWidth = ch * 0.018;
    pen.beginPath();
    pen.roundRect(cw * 0.118, ch * 0.15, cw * 0.764, ch * 0.7, ch * 0.08);
    pen.stroke();
  }, w + 0.195, h + 0.195, { transparent: true, opacity: 0.64, depthWrite: false, blending: THREE.AdditiveBlending });
  mesh(zone, plane(w + 0.195, h + 0.195), glow, at(face, 0, 0, 0.001));
}

function radarScreen(k, base) {
  const { B, M, zone, screens, parts } = k;
  const [w, h] = [0.63, 0.464];
  const face = at(base, 0.018, 0.053, 0.047, FLAT + 0.14);
  B.add(wedge(w + 0.19, h + 0.09, 0.012, 0.079), M.deckPlate, at(base, 0.018, 0, 0.047));
  bezel(k, face, w, h);
  mesh(zone, plane(w, h), screens.radar, face, 'dodgers-radar-plot');
  const scan = holder(zone, at(face, 0, -h * 0.02, 0.002), 'dodgers-radar-sweep').userData.inner;
  const range = h * 0.405;
  scan.add(new THREE.Mesh(plane(range, 0.006).translate(range / 2, 0, 0), M.sweep));
  scan.add(new THREE.Mesh(new THREE.CircleGeometry(range, 20, -0.34, 0.34), lit('#BDFF8D', { opacity: 0.16 })));
  scan.add(new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), M.burst));
  scan.userData = { rest: (t) => -t * 1.8, way: 1 };
  parts.dials.push(scan);

  const tube = at(face, -0.437, -0.006, -0.013);
  B.add(roller(0.047, 0.48), M.teal, tube);
  for (const y of [-0.158, 0.003, 0.161]) B.add(roller(0.05, 0.011), M.dark, at(tube, 0, y, 0));
  for (let i = 0; i < 6; i += 1) {
    lamp(k, at(face, -0.439, -0.174 + i * 0.068, 0.034, Math.PI / 2), 0.013, PAL.pinkLight, i % 3);
  }
  B.add(panel(0.075, 0.439, 0.031), M.dark, at(face, 0.413, -0.009, -0.008));
  for (let i = 0; i < 9; i += 1) {
    B.add(panel(0.026, 0.023, 0.007), M.lamp(i % 2 ? PAL.pinkLight : PAL.magenta, i % 3), at(face, 0.413, -0.172 + i * 0.041, 0.013));
  }
  for (const y of [-0.117, 0.103]) {
    B.add(panel(0.074, 0.013, 0.007), M.line, at(face, -0.364, y, -0.014));
    B.add(panel(0.04, 0.013, 0.007), M.line, at(face, 0.376, y, -0.014));
  }

  // Both controls share the sloping hood. Its lip overlaps the far edge of the glass.
  const hood = at(base, 0.018, 0.072, -0.215);
  B.add(wedge(0.34, 0.24, 0.026, 0.105), M.teal, hood);
  const faceTilt = Math.atan2(0.079, 0.24);
  const badge = at(hood, 0, 0.053, 0.046, FLAT + faceTilt);
  const outline = triangle(0.118);
  outline.holes.push(triangle(0.085));
  B.add(new THREE.ShapeGeometry(outline), lit('#F572C4'), badge);
  for (const x of [-0.092, 0.092]) {
    stick(k, at(hood, x, 0.088, -0.062, faceTilt), 0.092, -0.15);
    B.add(panel(0.008, 0.157, 0.006), M.dark, at(badge, x, 0.007, -0.001));
  }
}

function radar(k) {
  const base = bank(k, 1.346, 1.06);
  radarDome(k, at(base, -0.129, 0, -0.092));
  redDome(k, at(base, 0.233, 0, 0.172), 0.05);
  grille(k, at(base, 0.366, 0, -0.111));
  tiles(k, at(base, 0.332, 0, 0.285), [PAL.red, PAL.orange], 0.076, 0.052);
  radarScreen(k, bank(k, 1.604, 1.17, 0.77));
}

///////////////
// Building and movement
///////////////

export function build({ zones }) {
  const { M, blinking } = paints();
  const parts = { dials: [], meters: [], levers: {}, blinking, spin: 1, flare: 0, t: 0 };
  const screens = {
    dial: picture(drawDial, 0.474, 0.33),
    strip: picture(drawStrip, 0.46, 0.12),
    cross: picture(drawCross, 0.29, 0.29),
    grid: picture(drawGrid, 0.76, 0.30),
    radar: picture(drawRadar, 0.63, 0.464, { alphaTest: 0.45 }),
    depart: picture(drawLabel('PULL', '#F0CE8C', '#3F5962'), 0.20, 0.063),
    home: picture(drawLabel('HOME', '#BCEEB2', '#3F5962'), 0.20, 0.063),
  };
  for (const [name, buildArea] of [
    ['console', (k) => { shell(k); fascia(k); central(k); portBanks(k); starboardBanks(k); }],
    ['wings', (k) => { wing(k, -1); wing(k, 1); }],
    ['radar-banks', radar],
  ]) {
    const zone = new THREE.Group();
    zone.name = `dodgers-${name}`;
    zones.bridge.add(zone);
    const B = batch();
    buildArea({ B, M, zone, parts, screens });
    B.into(zone);
  }
  pose(parts);
  return parts;
}

function pose(parts) {
  const turn = TURNS * TAU * smooth(parts.spin);
  for (const dial of parts.dials) dial.rotation.z = dial.userData.rest(parts.t) + dial.userData.way * turn;
  const kick = Math.sin(clamp(parts.spin) * Math.PI);
  for (const meter of parts.meters) {
    meter.scale.y = clamp(0.39 + 0.29 * Math.sin(parts.t * 1.3 + meter.userData.at)
      + 0.54 * Math.abs(Math.sin(parts.spin * 14)) * kick, 0.06, 1);
  }
}

function pull(lever, p) {
  lever.userData.inner.rotation.x = REST + PULL * Math.sin(Math.PI * clamp(p));
}

export const controls = [
  {
    id: CONTROL.depart,
    part: 'dodgers-lever-depart',
    kind: 'lever',
    act: 'depart',
    label: 'Main drive lever: take off',
    seconds: 1.1,
    move(p, parts) {
      if (!parts?.levers) return;
      pull(parts.levers.depart, p);
      parts.spin = p;
      pose(parts);
    },
  },
  {
    id: CONTROL.home,
    part: 'dodgers-lever-home',
    kind: 'lever',
    act: 'home',
    label: 'Return lever: fly home',
    seconds: 0.9,
    move(p, parts) {
      if (parts?.levers) pull(parts.levers.home, p);
    },
  },
  {
    id: 'radar',
    part: 'dodgers-radar',
    kind: 'button',
    act: 'scanner',
    label: 'Radar: look outside',
    seconds: 1.2,
    move(p, parts) {
      if (parts) parts.flare = Math.sin(Math.PI * clamp(p));
    },
  },
  {
    id: 'button',
    part: 'dodgers-red-button',
    kind: 'button',
    label: 'Red button: Earth pennant',
    seconds: 0.5,
    move(p, parts, { on }) {
      if (!parts?.button) return;
      parts.button.position.y = -0.014 * Math.sin(Math.PI * clamp(p));
      const height = smooth(on ? p : 1 - p);
      parts.pennant.visible = height > 0;
      parts.pennant.scale.y = height;
    },
  },
];

export function idle(t, parts) {
  if (!parts?.dials) return;
  parts.t = t;
  for (const lamp of parts.blinking.values()) {
    if (!lamp.phase) continue;
    const rate = lamp.phase === 1 ? 2.1 + lamp.seed : 1.3 + lamp.seed * 0.8;
    lamp.material.color.copy(Math.sin(t * rate + lamp.seed * 9) > -0.45 ? lamp.on : lamp.off);
  }
  pose(parts);
  parts.burst.rotation.y = 0.23 * Math.sin(t * 1.1);
  parts.burst.rotation.z = 0.18 * Math.sin(t * 0.8);
  parts.burst.scale.setScalar(1 + 0.065 * Math.sin(t * 3) + 0.18 * parts.flare);
}