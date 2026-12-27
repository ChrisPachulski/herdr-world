// The forward niches, port hatch and ladder station. The floors and operating positions come
// from plan.js. Both areas build in the hold zone so the fittings are visible through its portal.
import { THREE, basic, canvasTex, std, sign, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { ALCOVE, CORRIDOR, COCKPIT, LADDER, HATCH, SIDE_ENTRY, FIT, alcoveWall } from './plan.js';
import { LAMPS, bin, quad, block, cube, rod, mesh, hitBox, painted, surfaces, sessionList, sessionKey, blink, hash } from './kit.js';

const BERTH = FIT.berth;
const HAM = FIT.hammock;
const REF = FIT.refresher.at;
const LEVER = FIT.hatchControl;
const BOX = FIT.ladderBox;
const A0 = ALCOVE.aft + 0.09;
const A1 = ALCOVE.fore;
const ROOF = ALCOVE.roof;
const C0 = CORRIDOR.aft;
const C1 = CORRIDOR.fore;
const CW = CORRIDOR.half + 0.1;
const CROOF = CORRIDOR.roof;
const LADDER_WALL = C1 + 0.044;
const PORT_END = 3.85;
const KNEE = 1.8;
const PX = HATCH.inner;
const SWING = HATCH.drop;
const OPEN_S = 2.4;
const LIGHT = { alcove: 6.8, corridor: 2.6 };
const LOW = 0.28;
const RIBBED = 0.36;                                // metres of hose one repeat of its ribs covers

const GREEN = new THREE.Color('#5BFF8E');
const AMBER = new THREE.Color('#FFB23A');
const RED = new THREE.Color('#FF3A24');
const DIM = new THREE.Color('#2A1C10');
const STRIP_ON = new THREE.Color(LAMPS.bunk);
const STRIP_OFF = new THREE.Color('#555045');
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

const clipped = (lo, hi, low, high, cut) => [
  [lo + cut, low], [hi - cut, low], [hi, low + cut], [hi, high - cut],
  [hi - cut, high], [lo + cut, high], [lo, high - cut], [lo, low + cut],
];
const HATCH_OUTLINE = clipped(HATCH.from, HATCH.to, 0, HATCH.high, HATCH.chamfer);
const NECK = CORRIDOR.opening;
const NECK_OUTLINE = [
  [-NECK.half, 0], [NECK.half, 0], [NECK.half, 1.81], [NECK.half - 0.23, NECK.high],
  [-NECK.half + 0.23, NECK.high], [-NECK.half, 1.81],
];
const WELL = {
  x: LADDER.well.half[0],
  aft: LADDER.well.at[1] - LADDER.well.half[1],
  fore: LADDER.well.at[1] + LADDER.well.half[1],
};
const BACK = [0, 0, -1];
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const INBOARD = [-1, 0, 0];
const AISLE = [1, 0, 0];

const wallAt = (z, y, side) => Math.min(alcoveWall(z, y, side), 1.9 - Math.max(0, y - KNEE) * 0.5);
const portAt = (z, y) => z <= PORT_END ? PX : wallAt(z, y, 1);

// The hard rim of a plate is a separate material so it catches the grazing light.
function face(into, shape, at, normal) {
  const verts = shape.map(([u, v]) => new THREE.Vector2(u, v));
  const triangles = THREE.ShapeUtils.triangulateShape(verts, []);
  const outward = new THREE.Vector3(...normal);
  const us = shape.map(([u]) => u);
  const vs = shape.map(([, v]) => v);
  const u0 = Math.min(...us), v0 = Math.min(...vs);
  const w = Math.max(...us) - u0, h = Math.max(...vs) - v0;
  for (const ids of triangles) {
    const points = ids.map((i) => at(...shape[i]));
    const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
    const n = b.sub(a).cross(c.sub(a)).normalize();
    const sameSide = n.dot(outward) >= 0;
    if (!sameSide) n.negate();
    for (const k of sameSide ? [0, 1, 2] : [0, 2, 1]) {
      const i = ids[k];
      into.position.push(...points[k]);
      into.normal.push(n.x, n.y, n.z);
      into.uv.push((us[i] - u0) / w, (vs[i] - v0) / h);
    }
  }
}

// Heaps of loose triangles moved into their bins with the light running smoothly over all of them
// together, round any edge that turns less than `crease`.
function smoothInto(parts, crease = 0.9) {
  const loose = new THREE.BufferGeometry();
  loose.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap(([, from]) => from.position), 3));
  const normals = smoothed(loose, crease).attributes.normal.array;
  let at = 0;
  for (const [into, from] of parts) {
    for (const x of from.position) into.position.push(x);
    for (const x of from.uv) into.uv.push(x);
    for (let i = 0; i < from.position.length; i += 1) into.normal.push(normals[at + i]);
    at += from.position.length;
  }
  loose.dispose();
}

// An outline with its corners rounded to `r`, each in the same number of points whatever its size.
function eased(shape, r, steps = 3) {
  if (!r) return shape;
  return shape.flatMap((p, i) => {
    const [a, c] = [shape[(i + shape.length - 1) % shape.length], shape[(i + 1) % shape.length]].map((q) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const reach = Math.min(r, long * 0.45) / long;
      return [p[0] + (q[0] - p[0]) * reach, p[1] + (q[1] - p[1]) * reach];
    });
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      return [0, 1].map((d) => (1 - t) ** 2 * a[d] + 2 * t * (1 - t) * p[d] + t * t * c[d]);
    });
  });
}

// A moulded plate: its rim rolls over from the outer outline to the inner one, corners rounded.
function plate(bins, outer, inner, at, normal, r = 0.02, steps = 3) {
  const [a, b] = [eased(outer, r), eased(inner, r)];
  const ring = (k) => {
    const turn = (k / steps) * Math.PI / 2;
    const across = 1 - Math.cos(turn);
    return a.map((p, i) => at(p[0] + (b[i][0] - p[0]) * across, p[1] + (b[i][1] - p[1]) * across, Math.sin(turn)));
  };
  const [rim, panel] = [bin(), bin()];
  for (let k = 0; k < steps; k += 1) {
    const [low, high] = [ring(k), ring(k + 1)];
    for (let i = 0; i < a.length; i += 1) {
      const j = (i + 1) % a.length;
      quad(rim, [low[i], low[j], high[j], high[i]], normal);
    }
  }
  face(panel, b, (u, v) => at(u, v, 1), normal);
  smoothInto([[bins[0], rim], [bins[1], panel]]);
}

// A box with rounded edges and corners, leaned about the ship's crosswise axis by `lean`.
function soft(into, w, h, d, x, y, z, r, asked = 1, lean = 0) {
  const steps = r < 0.026 && asked < 3 ? 1 : asked; // a small edge is rounded in fewer faces
  const shape = roundedBox(w, h, d, r, steps);
  const { position, normal } = shape.attributes;
  const uv = [];
  for (let i = 0; i < position.count; i += 3) {
    const n = [0, 1, 2].map((c) => Math.abs(normal.array[i * 3 + c] + normal.array[i * 3 + 3 + c] + normal.array[i * 3 + 6 + c]));
    const axis = n.indexOf(Math.max(...n));
    for (let k = i; k < i + 3; k += 1) {
      const p = [position.getX(k) / w, position.getY(k) / h, position.getZ(k) / d];
      uv.push(0.5 + p[axis === 0 ? 2 : 0], 0.5 + p[axis === 1 ? 2 : 1]);
    }
  }
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  put(into, lean ? shape.rotateX(lean) : shape, x, y, z);
}

// The rounded lens of a strip lamp, its length along u, so its glow falls off toward its sides.
function lens(into, w, h, d, x, y, z) {
  const sizes = [w, h, d];
  const long = sizes.indexOf(Math.max(...sizes));
  const wide = [0, 1, 2].filter((c) => c !== long).sort((p, q) => sizes[q] - sizes[p])[0];
  const shape = roundedBox(w, h, d, Math.min(...sizes) / 2, 1);
  const { position } = shape.attributes;
  const uv = [];
  for (let i = 0; i < position.count; i += 1) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    uv.push(0.5 + p[long] / sizes[long], 0.5 + p[wide] / sizes[wide]);
  }
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  put(into, shape, x, y, z);
}

// A solid turned piece from a to b, closed at both ends, their edges rounded by `bevel`.
function turned(into, a, b, r0, r1 = r0, bevel = 0.004, sides = 16) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const long = from.distanceTo(to);
  const e = Math.min(bevel, long / 2, r0, r1);
  const steps = e < 0.012 ? 1 : 3;
  const arc = Array.from({ length: steps + 1 }, (_, k) => (k / steps) * Math.PI / 2);
  const profile = [[0, 0], ...arc.map((t) => [r0 - e + e * Math.sin(t), e - e * Math.cos(t)]),
    ...arc.map((t) => [r1 - e + e * Math.cos(t), long - e + e * Math.sin(t)]), [0, long]];
  const shape = smoothed(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), 0.9);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  put(into, shape.applyQuaternion(turn), ...a);
}

// A frame round an opening at z, its legs standing on the deck: one eased band carried round the
// outline (counter-clockwise from the foot of one leg to the other's), mitred at each corner.
function band(into, z, line, thick, depth, r = 0.016) {
  const section = eased([[0, -depth / 2], [thick, -depth / 2], [thick, depth / 2], [0, depth / 2]], r);
  const along = line.slice(1).map((p, i) => {
    const [dx, dy] = [p[0] - line[i][0], p[1] - line[i][1]];
    const long = Math.hypot(dx, dy);
    return [dy / long, -dx / long];
  });
  const rings = line.map((p, i) => {
    const [m, n] = [along[Math.max(0, i - 1)], along[Math.min(along.length - 1, i)]];
    const share = 1 + m[0] * n[0] + m[1] * n[1];
    return section.map(([out, dz]) => [p[0] + (out * (m[0] + n[0])) / share, p[1] + (out * (m[1] + n[1])) / share, z + dz]);
  });
  const loose = bin();
  for (let i = 1; i < rings.length; i += 1) {
    const [nx, ny] = along[i - 1];
    for (let k = 0; k < section.length; k += 1) {
      const j = (k + 1) % section.length;
      const [du, dz] = [section[j][0] - section[k][0], section[j][1] - section[k][1]];
      quad(loose, [rings[i - 1][k], rings[i][k], rings[i][j], rings[i - 1][j]], [nx * dz, ny * dz, -du]);
    }
  }
  smoothInto([[into, loose]], 0.6);
}

function put(into, geometry, x = 0, y = 0, z = 0) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, normal, uv } = shape.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv.getX(i), uv.getY(i));
  }
  if (shape !== geometry) shape.dispose();
  geometry.dispose();
}

// Reinforced hoses use a single smooth tube with a ribbed finish. Hose collars are real sleeves.
function hose(into, path, radius, segments = 16, ribs = 8) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(curve, Math.round(segments * 1.5), radius, Math.max(Math.min(ribs, 16), radius > 0.03 ? 14 : 10), false);
  const { uv } = tube.attributes;
  const turns = curve.getLength() / RIBBED;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * turns);
  put(into, tube);
}

// A round fastener, shaded from above.
function stud(pen, x, y, r) {
  for (const [dy, size, colour] of [[r * 0.35, r * 1.25, '#2E2D28'], [0, r, '#6E6B5F'], [-r * 0.3, r * 0.55, '#8F8B7D']]) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y + dy, size, 0, Math.PI * 2);
    pen.fill();
  }
}

function etched(pen, w, h) {
  pen.fillStyle = '#55544B';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(26, 24, 19, 0.13)' : 'rgba(168, 162, 145, 0.13)';
    pen.fillRect(w * hash(i + 37), h * hash(i + 53), 2 + 26 * hash(i + 97), 1);
  }
  pen.fillStyle = '#35352F';
  pen.fillRect(0, 0, w, 4);
  pen.fillRect(0, 0, 4, h);
  pen.fillStyle = 'rgba(168, 162, 145, 0.22)';
  pen.fillRect(0, 4, w, 1);
  pen.fillRect(4, 0, 1, h);
  for (let k = 0; k < 4; k += 1) stud(pen, 17, h * k / 4 + 17, 4);
}

function rubbedPanel(pen, w, h) {
  pen.fillStyle = '#666358';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i += 1) {
    pen.fillStyle = i % 3 ? '#28282326' : '#B1A8912E';
    pen.fillRect(hash(i + 31) * w, hash(i + 73) * h, 2 + hash(i + 557) * 18, 1);
  }
  for (const x of [28, w - 28]) for (const y of [28, h - 28]) stud(pen, x, y, 5);
}

function weave(pen, w, h) {
  pen.fillStyle = '#B7AA8D';
  pen.fillRect(0, 0, w, h);
  for (const edge of [0.07, 0.79]) {
    pen.fillStyle = '#713D30';
    pen.fillRect(w * edge, 0, w * 0.14, h);
    pen.fillStyle = '#9A8061';
    pen.fillRect(w * (edge + 0.014), 0, w * 0.015, h);
  }
  for (let x = 0; x < w; x += 4) {
    pen.fillStyle = x % 8 ? '#1F1A1722' : '#FCF0D424';
    pen.fillRect(x, 0, 2, h);
  }
  for (let y = 0; y < h; y += 4) {
    pen.fillStyle = y % 12 ? '#231C1622' : '#FCF0D426';
    pen.fillRect(0, y, w, 2);
  }
  for (let i = 0; i < 420; i += 1) {
    pen.fillStyle = i % 2 ? '#362B2038' : '#F8ECD430';
    pen.fillRect(w * hash(i + 7), h * hash(i + 41), 2, 3 + 14 * hash(i + 3));
  }
}

// The glow of a strip lamp's lens: full along its middle, warmer and dimmer at its sides and ends.
function glow(pen, w, h) {
  const across = pen.createLinearGradient(0, 0, 0, h);
  const ends = pen.createLinearGradient(0, 0, w, 0);
  for (const [stop, colour] of [[0, '#CDBCA4'], [0.24, '#FAF4EA'], [0.5, '#FFFFFF'], [0.76, '#FAF4EA'], [1, '#CDBCA4']]) across.addColorStop(stop, colour);
  for (const [stop, dark] of [[0, 0.28], [0.07, 0], [0.93, 0], [1, 0.28]]) ends.addColorStop(stop, `rgba(70, 45, 22, ${dark})`);
  for (const fade of [across, ends]) {
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  }
}

function perforations(pen, w, h) {
  pen.fillStyle = '#51483A';
  pen.fillRect(0, 0, w, h);
  for (let y = 2; y < h - 4; y += 7) {
    for (let x = 3; x < w - 3; x += 7) {
      pen.fillStyle = '#A28D6D';
      pen.fillRect(x - 1, y, 5, 6);
      pen.fillStyle = '#F4DFBA';
      pen.fillRect(x, y, 3, 5);
    }
  }
}

// The photographed sets the alcove's own materials wear, over the wear the ship's shared ones have.
const SETS = {
  edge: { set: 'metal', setScale: 0.45, setStrength: [1.1, 1.6, 0.9] },
  insert: { set: 'steel', setScale: 0.9, setStrength: [0.7, 1.1, 0.7], mirror: 0.25 },
  steel: { set: 'metal', setScale: 0.35, setStrength: [0.8, 1, 0.8], grime: 0.3, chips: 0, relief: 0.15, mirror: 0.8 },
  bowl: { set: 'metal', setScale: 0.5, setStrength: [0.7, 0.8, 0.9], grime: 0.4, chips: 0.004, relief: 0.15, mirror: 0.6 },
  throat: { set: 'steel', setScale: 0.6, setStrength: [0.6, 0.8, 0.8], chips: 0, mirror: 0.3 },
  rubber: { set: 'plastic', setScale: 0.3, setStrength: [1, 2, 1], grime: 0.4, chips: 0, relief: 0.12, mirror: 0 },
  seal: { set: 'plastic', setScale: 0.3, setStrength: [1, 2, 1], grime: 0.4, chips: 0, relief: 0.12, mirror: 0 },
  sling: { set: 'canvas', setScale: 0.3, setStrength: [0.9, 2, 1], grime: 0.35, chips: 0, relief: 0.12, spread: 0.12, mirror: 0 },
  pouch: { set: 'leather', setScale: 0.5, setStrength: [0.7, 3, 1.4], grime: 0.35, chips: 0, relief: 0.12, spread: 0.12, mirror: 0 },
  tape: { set: 'canvas', setScale: 0.14, setStrength: [0.9, 2, 1], grime: 0.4, chips: 0, relief: 0.12, spread: 0.12, mirror: 0 },
};

function finishes() {
  const grille = canvasTex(112, 42, perforations);
  grille.wrapS = grille.wrapT = THREE.RepeatWrapping;
  const fall = canvasTex(256, 64, glow);
  const lit = (colour) => {
    const material = basic(colour);
    material.map = fall;
    return material;
  };
  const s = surfaces();
  const own = {
    skin: painted(etched, [512, 512], { rough: 0.78, metal: 0.23, bump: 0.006, metre: true }),
    panelFace: painted(rubbedPanel, [512, 410], { rough: 0.76, metal: 0.24, bump: 0.006 }),
    edge: std('#74716A', { rough: 0.54, metal: 0.38, flat: false }),
    insert: std('#4B4841', { rough: 0.7, metal: 0.27, flat: false }),
    steel: std('#929491', { rough: 0.42, metal: 0.4, flat: false }),
    bowl: std('#8D9086', { rough: 0.34, metal: 0.44, flat: false }),
    throat: std('#454943', { rough: 0.54, metal: 0.37, flat: false }),
    rubber: painted((pen, w, h) => {
      for (let u = 0; u < w; u += 1) {
        const rib = (0.5 - 0.5 * Math.cos((u / 16) * Math.PI * 2)) ** 0.7;
        pen.fillStyle = `rgb(${[[34, 48], [33, 46], [31, 40]].map(([low, more]) => Math.round(low + more * rib)).join()})`;
        pen.fillRect(u, 0, 1, h);
      }
    }, [256, 16], { color: '#D8CCB6', rough: 0.87, metal: 0, bump: 0.05 }),
    cloth: painted(weave, [512, 768], { rough: 0.96, metal: 0, bump: 0.014 }),
    sling: std('#5C4C3D', { rough: 0.96, metal: 0, flat: false, side: THREE.DoubleSide }),
    pouch: std('#5C4C3D', { rough: 0.9, metal: 0, flat: false }),
    tape: std('#8A6C4B', { rough: 0.92, metal: 0.05, flat: false, side: THREE.DoubleSide }),
    thread: std('#AA9B80', { rough: 0.95, metal: 0, flat: false }),
    seal: std('#353833', { rough: 0.85, metal: 0.1, flat: false }),
  };
  for (const [name, set] of Object.entries(SETS)) wear(own[name], { ...s.frame.userData.wearWith, ...set });
  return {
    ...s,
    ...own,
    perforated: new THREE.MeshBasicMaterial({ map: grille, toneMapped: false }),
    warm: lit('#F4DDB5'),
    lensEdge: basic('#9B8567'),
    pilotWhite: basic('#D4E1DF'),
    pilotBlue: basic('#8E9BCC'),
    lamp: lit(LAMPS.bunk),
    signal: basic('#FF3A24'),
    tell: basic('#2A1C10'),
  };
}

function bins(names) {
  return Object.fromEntries(names.split(' ').map((name) => [name, bin()]));
}

function finish(parent, b, m, label) {
  for (const [key, heap] of Object.entries(b)) mesh(parent, heap, m[key], `razorcrest-${label}-${key}`);
}

// The hull slope is brought up to the deck's shoulder without encroaching on the starboard nook.
function alcoveShell(b) {
  const zStops = [A0, HATCH.from, 2.2, 2.7, 3.25, ALCOVE.nookFrom - 0.11, ALCOVE.nookFrom - 0.1,
    PORT_END, 4.28, ALCOVE.nookTo + 0.1, ALCOVE.nookTo + 0.11, A1];
  const heights = [0, 0.55, 1.25, KNEE, ROOF];
  const sidePoint = (side, z, y) => [side * wallAt(z, y, side), y, z];
  for (let i = 1; i < zStops.length; i += 1) {
    const [z0, z1] = [zStops[i - 1], zStops[i]];
    for (const side of [-1, 1]) {
      if (side === 1 && z0 < PORT_END) continue;
      for (let j = 1; j < heights.length; j += 1) {
        const [y0, y1] = [heights[j - 1], heights[j]];
        quad(b.skin, [sidePoint(side, z0, y0), sidePoint(side, z1, y0), sidePoint(side, z1, y1), sidePoint(side, z0, y1)], [-side, 0, 0]);
      }
    }
    for (const [y, heap, n] of [[0, b.deck, UP], [ROOF, b.skin, DOWN]]) {
      quad(heap, [sidePoint(-1, z0, y), [portAt(z0, y), y, z0], [portAt(z1, y), y, z1], sidePoint(-1, z1, y)], n);
    }
  }
  quad(b.deck, [[-1.3, 0, ALCOVE.aft], [PX, 0, ALCOVE.aft], [PX, 0, A0], [-1.3, 0, A0]], UP);
  quad(b.worn, [[-0.55, 0.002, A0], [0.55, 0.002, A0], [0.55, 0.002, A1], [-0.55, 0.002, A1]], UP);
  for (let j = 1; j < heights.length; j += 1) {
    const [y0, y1] = [heights[j - 1], heights[j]];
    const [w0, w1] = [wallAt(PORT_END, y0, 1), wallAt(PORT_END, y1, 1)];
    quad(b.skin, [[PX, y0, PORT_END], [w0, y0, PORT_END], [w1, y1, PORT_END], [PX, y1, PORT_END]], [0, 0, (w0 + w1) / 2 - PX]);
  }
  // The sill remains at deck height. The legs of the opening stop where the plan narrows.
  const end = (outline, z, n) => {
    for (const side of [-1, 1]) {
      const jamb = outline[1][0];
      const wing = (y) => side > 0 ? portAt(z, y) : wallAt(z, y, -1);
      quad(b.skin, [[side * jamb, 0, z], [side * wing(0), 0, z], [side * wing(ROOF), ROOF, z], [side * jamb, ROOF, z]], n);
    }
    const [, [half], [, knee], [head, high]] = outline;
    face(b.skin, [[-half, knee], [-head, high], [head, high], [half, knee], [half, ROOF], [-half, ROOF]], (x, y) => [x, y, z], n);
  };
  end([null, [ALCOVE.opening.half], [0, 1.92], [ALCOVE.opening.half - 0.2, ALCOVE.opening.high]], A0, [0, 0, 1]);
  end(NECK_OUTLINE, A1, BACK);
  band(b.edge, A1, [...NECK_OUTLINE.slice(1), NECK_OUTLINE[0]], 0.072, 0.16);
  for (const z of [2.08, 3.62, 4.85]) {
    const left = -wallAt(z, ROOF, -1);
    const right = portAt(z, ROOF);
    cube(b.frame, right - left, 0.06, 0.13, (right + left) / 2, ROOF - 0.03, z, ['+v']);
    cube(b.insert, right - left, 0.015, 0.04, (right + left) / 2, ROOF - 0.065, z);
  }
  // The crosswise light makes both niches read from the hold side of the angled portal.
  for (const [x, wide] of [[-1.06, 0.68], [0.99, 0.63]]) {
    const z = x < 0 ? 2.93 : 3.65;
    soft(b.frame, wide + 0.08, 0.084, 0.17, x, ROOF - 0.055, z, 0.024, 2);
    soft(b.insert, wide + 0.012, 0.045, 0.11, x, ROOF - 0.087, z - 0.02, 0.016);
    lens(x < 0 ? b.lamp : b.warm, wide, 0.03, 0.071, x, ROOF - 0.107, z - 0.03);
  }
}

function berth(b) {
  const { from, to, top } = BERTH;
  const [lo, hi] = [Math.max(BERTH.x[0], -wallAt(to, 0, -1) + 0.025), BERTH.x[1] + 0.025];
  const z = (from + to) / 2;
  const x = (lo + hi) / 2;
  const w = hi - lo;
  const d = to - from;
  cube(b.insert, w - 0.065, 0.1, d - 0.11, x - 0.02, 0.049, z);
  soft(b.frame, w, 0.38, d - 0.03, x, 0.28, z, 0.022, 2);
  soft(b.quilt, w + 0.024, 0.097, d, x, top - 0.048, z, 0.038, 3);
  for (const [loY, hiY] of [[0.12, 0.32], [0.333, 0.442]]) {
    const panel = clipped(lo + 0.035, hi - 0.035, loY, hiY, 0.026);
    const inset = clipped(lo + 0.048, hi - 0.048, loY + 0.012, hiY - 0.012, 0.02);
    plate([b.edge, b.panelFace], panel, inset, (u, v, lip) => [u, v, from + 0.011 - lip * 0.006], BACK);
  }
  cube(b.insert, 0.19, 0.027, 0.012, x, 0.382, from - 0.001);
  turned(b.edge, [x - 0.079, 0.385, from - 0.013], [x + 0.079, 0.385, from - 0.013], 0.009, 0.009, 0.004, 10);
  cube(b.edge, 0.028, 0.028, d - 0.07, hi + 0.012, 0.459, z);
  for (const center of [from + 0.46, to - 0.45]) {
    const outer = clipped(center - 0.38, center + 0.38, 0.136, 0.398, 0.043);
    const inset = clipped(center - 0.359, center + 0.359, 0.154, 0.38, 0.032);
    plate([b.edge, b.panelFace], outer, inset, (u, v, lip) => [hi + 0.005 + lip * 0.007, v, u], AISLE);
    soft(b.edge, 0.034, 0.022, 0.22, hi + 0.014, 0.356, center, 0.009, 2);
  }
  // The blanket is one cloth: it lies in shallow folds, rounds the aisle edge and hangs down it, and
  // hangs over the foot with the stripes running on round the bend.
  const fold = (u) => Math.sin(u * Math.PI * 9) * 0.008 + Math.cos(u * Math.PI * 3) * 0.006;
  const cloth = bin();
  const sheet = (rows, columns, point, uv, facing) => {
    for (let i = 0; i < columns; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const ends = [[i + 1, j + 1], [i, j + 1], [i, j], [i + 1, j]].map(([p, q]) => [p / columns, q]);
        quad(cloth, ends.map(([u, q]) => point(u, q)), facing(j), ends.map(([u, q]) => uv(u, q)));
      }
    }
  };
  const over = (u) => lo + 0.015 + u * (w - 0.016);
  const BACK_ROWS = 14;
  const flat = (u, q) => {
    const run = q / BACK_ROWS;
    const wrinkle = 0.005 * Math.sin(run * 17 + u * 5) * Math.sin(run * 7 + 1) * Math.sin(Math.PI * Math.min(1, run * 1.02)) + 0.006 * run;
    return [over(u), top + 0.02 + fold(u) + wrinkle, from + 1.12 - 1.105 * run];
  };
  const foot = [[0.026, -0.004], [0.02, -0.02], [0.006, -0.032], [-0.012, -0.037], [-0.04, -0.038], [-0.095, -0.035], [-0.15, -0.031]];
  const hang = (u, q) => (q === 0 ? flat(u, BACK_ROWS) : [over(u), top + foot[q - 1][0] + fold(u), from + foot[q - 1][1] - fold(u) * Math.min(1, q / 4)]);
  sheet(BACK_ROWS, 28, flat, (u, q) => [u, 1 - 0.84 * (q / BACK_ROWS)], () => UP);
  sheet(foot.length, 28, hang, (u, q) => [u, 0.16 * (1 - q / foot.length)], (j) => (j < 3 ? UP : BACK));
  const side = [[0, 0], [0.013, -0.002], [0.024, -0.011], [0.033, -0.028], [0.036, -0.06], [0.035, -0.13]];
  const drape = (s, q) => {
    const [x0, y0, z0] = flat(1, (1 - s) * BACK_ROWS);
    const [out, drop] = side[q];
    return [x0 + out + (q > 2 ? 0.004 * Math.sin(s * 31) * (q - 2) / 3 : 0), y0 + drop + (q > 3 ? 0.007 * Math.sin(s * 29) : 0), z0];
  };
  sheet(side.length - 1, 28, drape, (s, q) => [0.995 - 0.036 * q, 0.16 + 0.84 * s], (j) => (j < 2 ? UP : AISLE));
  // At the foot's corner the two hanging sides are one cloth, drawn round it.
  const round = [0, 2, 3, 5, 6, 7];
  sheet(side.length - 1, 2, (u, q) => {
    const [a, c] = [drape(0, q), hang(1, round[q])];
    const bow = 0.012 * Math.sin(u * Math.PI) * Math.min(1, q / 2);
    return [0, 1, 2].map((d) => a[d] + (c[d] - a[d]) * u + [bow, 0, -bow][d]);
  }, (u, q) => [0.995 - 0.036 * q, 0.16 * (1 - u)], (j) => [1, j ? 0.3 : 2, -1]);
  // Its near end is turned under, so it lies on the pad with a thickness.
  const hem = (u, q) => { const [x0, y0, z0] = flat(u, 0); return [[x0, y0, z0], [x0, y0 - 0.006, z0 + 0.007], [x0, top - 0.002, z0 + 0.006]][q]; };
  sheet(2, 28, hem, (u, q) => [u, 1 - 0.01 * q], () => [0, 0, 1]);
  smoothInto([[b.cloth, cloth]], 1.3);
  for (let i = 0; i < 28; i += 1) {
    const [tx, ty, tz] = hang((i + 0.5) / 28, foot.length);
    rod(b.thread, [tx, ty, tz], [tx + 0.003, ty - 0.04 - 0.02 * hash(i), tz + 0.003], 0.0025, 3);
  }
  const bolster = bin();
  turned(bolster, [x - w / 2 + 0.05, 0, 0], [x + w / 2 - 0.05, 0, 0], 0.079, 0.079, 0.03, 22);
  for (let i = 0; i < bolster.position.length; i += 3) {
    bolster.position[i + 1] = bolster.position[i + 1] * 0.8 + top + 0.063;
    bolster.position[i + 2] += to - 0.17;
  }
  smoothInto([[b.cover, bolster]], 0.9);

  // A shallow louvred panel and its upturned lip above the pad.
  const wall = -wallAt(to, 1.23, -1) + 0.045;
  cube(b.insert, 0.027, 0.9, d - 0.18, wall, 1.18, z);
  for (let i = 0; i < 9; i += 1) {
    block(b.frame, [wall + 0.02, 0.80 + i * 0.091, z], [[1, -0.5, 0], [0.5, 1, 0], [0, 0, 1]], [0.025, 0.021, d / 2 - 0.113]);
  }
  for (const end of [from + 0.065, to - 0.065]) {
    soft(b.edge, 0.054, 1.09, 0.059, wall + 0.008, 1.23, end, 0.018, 2);
    soft(b.insert, 0.064, 0.21, 0.073, wall + 0.01, 1.56, end, 0.016, 2);
  }
  const brow = Math.max(wall + 0.15, -ALCOVE.floor - 0.07);
  soft(b.frame, brow - wall, 0.078, d - 0.11, (wall + brow) / 2, 1.79, z, 0.022, 2);
  cube(b.edge, 0.023, 0.025, d - 0.17, brow + 0.007, 1.76, z);
  for (const y of [0.78, 1.57]) {
    for (const z0 of [from + 0.12, to - 0.12]) rod(b.steel, [wall, y, z0], [wall + 0.044, y, z0], 0.012, 6);
  }
  const lampZ = from - 0.06;
  soft(b.insert, w, 0.154, 0.105, x, 1.94, lampZ, 0.03, 2);
  soft(b.edge, w - 0.105, 0.097, 0.024, x, 1.92, lampZ - 0.055, 0.01, 2);
  lens(b.lamp, w - 0.155, 0.032, 0.016, x, 1.918, lampZ - 0.067);
}

function hammock(zone, b, m) {
  const group = new THREE.Group();
  const middle = (HAM.from + HAM.to) / 2;
  group.name = 'razorcrest-hammock';
  group.position.set(HAM.x, HAM.hooks, middle);
  zone.add(group);
  const sling = bin(), bands = bin();
  const point = (u, v, lift = 0) => {
    const sag = 1 - u * u;
    return [v * (0.042 + 0.23 * sag), -sag * (HAM.sag - v * v * 0.11) + lift, u * (HAM.to - HAM.from) / 2];
  };
  const LONG = 24;
  const across = (u, v) => 0.006 * (1 - u * u) * Math.sin(v * 9 + u * 2);
  for (let i = 0; i < LONG; i += 1) {
    const [u0, u1] = [(2 * i) / LONG - 1, (2 * i + 2) / LONG - 1];
    for (let j = 0; j < 8; j += 1) {
      const [v0, v1] = [j / 4 - 1, (j + 1) / 4 - 1];
      quad(sling, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => point(u, v, across(u, v))), UP);
    }
    for (const v of [-0.93, -0.45, 0, 0.45, 0.93]) {
      quad(bands, [[u0, v - 0.065], [u1, v - 0.065], [u1, v + 0.065], [u0, v + 0.065]].map(([u, w]) => point(u, w, 0.012)), UP);
    }
  }
  const [slack, flatBands] = [{ ...sling }, { ...bands }];
  for (const heap of [sling, bands]) Object.assign(heap, bin());
  smoothInto([[sling, slack]], 1.2);
  smoothInto([[bands, flatBands]], 1.2);
  // Its long edges are hemmed round a cord.
  for (const v of [-1, 1]) {
    const cord = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...point(i / 6 - 1, v, across(i / 6 - 1, v))));
    put(bands, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord), LONG, 0.0075, 6));
  }
  for (const [end, z] of [[-1, HAM.from], [1, HAM.to]]) {
    put(b.steel, new THREE.TorusGeometry(0.032, 0.008, 8, 18).rotateY(Math.PI / 2), HAM.x, HAM.hooks + 0.015, z);
    rod(b.steel, [HAM.x, HAM.hooks + 0.04, z], [HAM.x, ROOF, z], 0.014, 12);
    for (const v of [-0.7, 0.7]) rod(bands, point(0.93 * end, v), [0, 0.012, z - middle], 0.01, 8);
  }
  mesh(group, sling, m.sling, 'razorcrest-hammock-sling');
  mesh(group, bands, m.tape, 'razorcrest-hammock-webbing');
  const z = middle + 0.03;
  soft(b.insert, 0.32, 0.054, 1.12, HAM.x, ROOF - 0.026, z, 0.02, 2);
  for (const offset of [-0.081, 0.081]) {
    cube(b.edge, 0.085, 0.038, 1.02, HAM.x + offset, ROOF - 0.053, z);
    lens(b.lamp, 0.04, 0.02, 0.96, HAM.x + offset, ROOF - 0.0725, z);
  }
  hitBox(zone, 'razorcrest-bunk-lamp', 0.68, 0.10, HAM.to - HAM.from + 0.2, HAM.x, ROOF - 0.055, middle);
  hitBox(zone, 'razorcrest-bunk-berth', 0.62, 0.17, BERTH.to - BERTH.from - 0.08,
    (BERTH.x[0] + BERTH.x[1]) / 2 + 0.027, BERTH.top - 0.03, (BERTH.from + BERTH.to) / 2);
  return group;
}

// Oval seat and vacuum throat from the forward hold views, with a canted mounting and a dark
// return inside the bowl. The short pedestal hides its waste union and the plinth carries two pipes.
function refresher(b) {
  const [x, , z] = REF;
  soft(b.insert, 0.72, 0.17, 0.70, x - 0.025, 0.085, z + 0.045, 0.02);
  soft(b.edge, 0.74, 0.036, 0.74, x - 0.025, 0.185, z + 0.045, 0.013, 2);
  cube(b.skin, 0.60, 0.026, 0.61, x - 0.028, 0.207, z + 0.05);
  put(b.steel, new THREE.CylinderGeometry(0.13, 0.17, 0.245, 28), x, 0.32, z + 0.045);
  soft(b.insert, 0.39, 0.31, 0.22, x + 0.012, 0.48, z + 0.18, 0.035, 2);

  const shell = [[0.10, -0.147], [0.16, -0.117], [0.212, -0.072], [0.244, -0.016],
    [0.246, 0.018], [0.225, 0.042], [0.194, 0.04], [0.179, 0.012]];
  const inner = [[0.179, 0.012], [0.15, -0.039], [0.106, -0.076], [0.047, -0.11], [0, -0.119]];
  for (const [heap, profile] of [[b.bowl, shell], [b.throat, inner]]) {
    const ring = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(10), 36);
    ring.scale(1, 1, 1.23).rotateX(-0.79).rotateY(0.10);
    put(heap, ring, x, 0.61, z - 0.034);
  }
  for (const side of [-1, 1]) {
    const dx = side * 0.272;
    const rail = [[x + dx, 0.48, z - 0.072], [x + dx, 0.65, z - 0.068], [x + dx, 0.71, z + 0.01], [x + dx, 0.72, z + 0.21]];
    hose(b.steel, rail, 0.026, 9, 7);
    turned(b.edge, [x + dx, 0.711, z + 0.04], [x + dx, 0.718, z + 0.14], 0.034, 0.034, 0.006);
  }
  hose(b.steel, [[x - 0.14, 0.49, z + 0.18], [x - 0.17, 0.42, z + 0.15],
    [x - 0.10, 0.32, z + 0.035], [x + 0.015, 0.31, z - 0.006]], 0.024, 8, 7);
  hose(b.rubber, [[x - 0.20, 0.46, z - 0.16], [x - 0.24, 0.31, z - 0.24],
    [x - 0.17, 0.25, z - 0.21], [x - 0.13, 0.25, z + 0.16], [x - 0.08, 0.27, z + 0.36]], 0.056, 20);
  hose(b.steel, [[x + 0.22, 0.11, z - 0.32], [x + 0.33, 0.11, z - 0.24],
    [x + 0.33, 0.115, z + 0.25], [x + 0.23, 0.13, z + 0.39]], 0.036, 10, 7);
  hose(b.rubber, [[1.53, 2.17, 4.94], [1.52, 1.71, 4.85], [1.41, 1.35, 4.83],
    [1.40, 0.96, 4.76], [1.42, 0.65, 4.70], [x + 0.15, 0.49, z + 0.15]], 0.045, 18);

  const panel = clipped(0.84, 1.43, 0.77, 1.92, 0.07);
  const inset = clipped(0.862, 1.408, 0.794, 1.897, 0.065);
  plate([b.edge, b.insert], panel, inset, (u, v, lip) => [u, v, A1 - 0.018 - lip * 0.027], BACK);
  for (const y of [0.91, 1.36]) {
    cube(b.frame, 0.39, 0.06, 0.17, 1.135, y, A1 - 0.072);
    cube(b.edge, 0.38, 0.022, 0.032, 1.135, y + 0.03, A1 - 0.159);
  }
  for (const [x0, y, w] of [[1.08, 1.43, 0.22], [1.25, 1.42, 0.115]]) {
    put(b.cover, new THREE.CapsuleGeometry(0.048, w - 0.08, 4, 16).rotateZ(Math.PI / 2), x0, y, A1 - 0.148);
    rod(b.tape, [x0 + w * 0.2 - 0.0135, y, A1 - 0.148], [x0 + w * 0.2 + 0.0135, y, A1 - 0.148], 0.0505, 18);
  }
  soft(b.frame, 0.22, 0.14, 0.11, 1.30, 0.99, A1 - 0.134, 0.022, 2);
  for (const y of [0.957, 0.987, 1.017]) cube(b.edge, 0.154, 0.009, 0.013, 1.30, y, A1 - 0.195);
  turned(b.steel, [0.89, 1.13, A1 - 0.09], [0.89, 1.13, A1 - 0.23], 0.028, 0.028, 0.007);
  cube(b.frame, 0.73, 0.17, 0.095, 1.14, 2.038, A1 - 0.068);
  for (const lx of [0.91, 1.14, 1.37]) {
    quad(b.perforated, [[lx - 0.10, 1.98, A1 - 0.119], [lx + 0.10, 1.98, A1 - 0.119],
      [lx + 0.10, 2.09, A1 - 0.113], [lx - 0.10, 2.09, A1 - 0.113]], BACK);
  }
  const xSide = 1.52;
  soft(b.frame, 0.095, 0.38, 0.32, xSide, 1.50, 4.31, 0.024, 2);
  const serviceRim = clipped(4.18, 4.45, 1.34, 1.67, 0.026);
  const serviceFace = clipped(4.2, 4.43, 1.36, 1.65, 0.021);
  plate([b.edge, b.panelFace], serviceRim, serviceFace, (u, v, lip) => [xSide - 0.058 + lip * 0.005, v, u], INBOARD);
  for (let i = 0; i < 4; i += 1) cube(b.pilotBlue, 0.008, 0.017, 0.025, xSide - 0.069, 1.42 + i * 0.043, 4.27);
  for (const y of [1.411, 1.493, 1.576]) {
    turned(b.steel, [xSide - 0.0575, y, 4.36], [xSide - 0.0785, y, 4.36], 0.018, 0.014, 0.005, 18);
  }
  hose(b.rubber, [[1.51, 1.28, 4.41], [1.43, 1.03, 4.37], [1.43, 0.91, 4.46],
    [1.47, 0.97, 4.59], [1.48, 1.24, 4.61], [1.52, 1.27, 4.54]], 0.025, 16);
  soft(b.frame, 0.12, 0.055, 0.095, 1.51, 1.26, 4.49, 0.018, 2);
  turned(b.cover, [1.52, 1.13, 4.45], [1.422, 1.13, 4.45], 0.105, 0.117, 0.0119, 26);
  put(b.steel, new THREE.TorusGeometry(0.096, 0.009, 8, 26).rotateY(Math.PI / 2), 1.419, 1.13, 4.45);
  turned(b.steel, [1.426, 1.13, 4.45], [1.396, 1.13, 4.45], 0.028, 0.028, 0.007);
  for (const y of [0.63, 0.72]) {
    soft(b.frame, 0.095, 0.057, 0.19, 1.49, y, 4.06, 0.018, 2);
    lens(b.warm, 0.012, 0.022, 0.064, 1.441, y, 4.06);
  }
}

// The niche jambs and bulkhead equipment stay to the sides of the walking throat.
function nicheFittings(b) {
  const z = A1 - 0.12;
  for (const side of [-1, 1]) {
    const x = side * 0.806;
    cube(b.frame, 0.15, 2.03, 0.12, x, 1.015, z);
    const at = (u, v, lip) => [u, v, z - 0.066 + lip * 0.004];
    const slot = (h, w) => capsule(0, 0, h, w).map(([u, v]) => [x + v, 0.89 + u]);
    plate([b.edge, b.insert], slot(1.06, 0.075), slot(1.038, 0.056), at, BACK);
    cube(b.edge, 0.022, 1.9, 0.035, side * 0.751, 1.01, z - 0.025);
  }
  for (const y of [1.43, 1.50, 1.57, 1.64]) cube(b.pilotWhite, 0.043, 0.023, 0.009, 0.806, y, z - 0.083);
  const [cx, cz] = [-1.67, 2.45];
  soft(b.frame, 0.092, 0.82, 0.46, cx, 1.18, cz, 0.028, 2);
  soft(b.insert, 0.022, 0.42, 0.35, cx + 0.053, 1.16, cz, 0.009, 2);
  for (const y of [1.0, 1.13, 1.26]) soft(b.edge, 0.022, 0.024, 0.27, cx + 0.067, y, cz, 0.009);
  for (const [xx, yy, zz] of [[-1.78, 0.86, 4.15], [-1.80, 1.30, 4.5]]) {
    soft(b.frame, 0.086, 0.42, 0.38, xx, yy, zz, 0.028, 2);
    soft(b.insert, 0.023, 0.33, 0.29, xx + 0.044, yy, zz, 0.009, 2);
    soft(b.edge, 0.039, 0.042, 0.073, xx + 0.067, yy + 0.08, zz, 0.012, 2);
  }
  // Rolled kit on a hook behind the berth, cinched with two canvas loops.
  for (const [x0, z0] of [[-1.54, 3.12], [-1.60, 2.94]]) {
    const [rise, lean] = [0.12 * Math.cos(0.25), 0.12 * Math.sin(0.25)];
    turned(b.cover, [x0, 1.38 - rise, z0 - lean], [x0, 1.38 + rise, z0 + lean], 0.064, 0.076, 0.022, 18);
    for (const t of [-0.5, 0.42]) {
      const at = (s) => [x0, 1.38 + rise * s, z0 + lean * s];
      turned(b.tape, at(t - 0.13), at(t + 0.13), 0.0725 + 0.006 * t, 0.0733 + 0.006 * t, 0.002, 18);
    }
  }
  const x = -1.74;
  for (const z0 of [4.23, 4.49, 4.73]) {
    const y = 1.23 - 0.13 * (z0 - 4.23);
    // A stuffed pouch, its flap folded over the top and strapped down.
    const lean = Math.atan(0.25);
    const on = (out, up) => [x + out, y + up * Math.cos(lean), z0 + up * Math.sin(lean)];
    soft(b.pouch, 0.096, 0.48, 0.236, x, y, z0, 0.042, 2, lean);
    soft(b.cover, 0.108, 0.15, 0.226, ...on(0.004, 0.172), 0.04, 2, lean);
    soft(b.tape, 0.022, 0.16, 0.036, ...on(0.047, 0.045), 0.008, 1, lean);
    soft(b.edge, 0.022, 0.034, 0.053, ...on(0.056, 0.066), 0.008, 2, lean);
  }
}

function portReveal(b) {
  const center = (HATCH.from + HATCH.to) / 2;
  const surround = [[A0, 0], HATCH_OUTLINE[0], ...HATCH_OUTLINE.slice(1).reverse(),
    [PORT_END, 0], [PORT_END, ROOF], [A0, ROOF]];
  face(b.skin, surround, (z, y) => [PX, y, z], INBOARD);
  // The coaming round the opening is one half-round bead, dark where it turns into the reveal.
  const BEAD = 7;
  const bead = Array.from({ length: BEAD + 1 }, (_, k) => {
    const turn = (k / BEAD) * Math.PI;
    const out = 0.026 + 0.026 * Math.cos(turn);
    return clipped(HATCH.from - out, HATCH.to + out, 0, HATCH.high + out, HATCH.chamfer + out * 0.23)
      .map(([z, y]) => [PX - 0.031 * Math.sin(turn) - 0.004 * (1 - k / BEAD), y, z]);
  });
  const [rolled, turnedIn] = [bin(), bin()];
  const gasket = clipped(HATCH.from + 0.054, HATCH.to - 0.054, 0, HATCH.high - 0.057, HATCH.chamfer - 0.03);
  for (let i = 0; i < HATCH_OUTLINE.length; i += 1) {
    const j = (i + 1) % HATCH_OUTLINE.length;
    const [a, c] = [HATCH_OUTLINE[i], HATCH_OUTLINE[j]];
    const inward = [0, HATCH.high - a[1] - c[1], 2 * center - a[0] - c[0]];
    const level = a[1] === 0 && c[1] === 0;
    const at = (p, x) => [x, p[1], p[0]];
    if (!level) {
      for (let k = 0; k < BEAD; k += 1) {
        const turn = ((k + 0.5) / BEAD) * Math.PI;
        const long = Math.hypot(inward[1], inward[2]);
        const [s0, s1] = [-Math.cos(turn) * inward[1] / long, -Math.cos(turn) * inward[2] / long];
        quad(k < BEAD - 2 ? rolled : turnedIn, [bead[k][i], bead[k][j], bead[k + 1][j], bead[k + 1][i]], [-Math.sin(turn), s0, s1]);
      }
    }
    // The reveal stands a hair inside the opening, clear of the hold's bulkhead in the same plane.
    const hair = level ? 0 : 0.003 / Math.hypot(inward[1], inward[2]);
    const [p, q] = [a, c].map(([z, y]) => [z + inward[2] * hair, y + inward[1] * hair]);
    quad(level ? b.deck : b.skin, [at(p, PX), at(p, HATCH.x), at(q, HATCH.x), at(q, PX)], inward);
    if (!level) {
      const seat = HATCH.x - 0.064;
      quad(b.seal, [at(a, seat), at(c, seat), at(gasket[j], seat), at(gasket[i], seat)], INBOARD);
      quad(b.edge, [at(gasket[i], seat), at(gasket[j], seat), at(gasket[j], seat + 0.022), at(gasket[i], seat + 0.022)], inward);
    }
  }
  smoothInto([[b.edge, rolled], [b.insert, turnedIn]], 0.7);
  for (const z of [center - 0.50, center + 0.50]) {
    cube(b.edge, HATCH.x - PX, 0.026, 0.035, (PX + HATCH.x) / 2, -0.012, z);
  }
  for (const x of [PX + 0.05, PX + 0.22, HATCH.x - 0.035]) {
    cube(b.edge, 0.019, 0.006, 1.08, x, 0.003, center);
  }
  // Linkage pockets on the reveal's jambs, kept outside the clear width.
  for (const side of [-1, 1]) {
    const z = center + side * ((HATCH.to - HATCH.from) / 2 - 0.028);
    soft(b.frame, 0.25, 0.40, 0.053, PX + 0.22, 0.68, z, 0.018, 2);
    turned(b.steel, [PX + 0.32, 0.51, z - side * 0.042], [PX + 0.32, 0.81, z - side * 0.042], 0.023, 0.023, 0.005);
    for (const y of [0.51, 0.80]) soft(b.edge, 0.107, 0.039, 0.085, PX + 0.30, y, z, 0.013, 2);
    for (const y of [0.43, 1.16, 1.59]) {
      turned(b.steel, [PX - 0.002, y, z + side * 0.063], [PX - 0.026, y, z + side * 0.063], 0.011, 0.011, 0.005, 12);
    }
  }
  soft(b.frame, 0.12, 0.046, 0.38, PX + 0.064, HATCH.high - 0.022, center + 0.16, 0.016, 2);
  cube(b.edge, 0.087, 0.016, 0.341, PX + 0.059, HATCH.high - 0.046, center + 0.16);
  lens(b.warm, 0.047, 0.016, 0.294, PX + 0.059, HATCH.high - 0.054, center + 0.16);
}

function hatchDoor(zone, m) {
  const hinge = new THREE.Group();
  hinge.name = 'razorcrest-hatch-door';
  hinge.position.set(HATCH.x, 0, 0);
  zone.add(hinge);
  const b = bins('frame edge insert panelFace');
  const z = (HATCH.from + HATCH.to) / 2;
  const outer = clipped(HATCH.from + 0.035, HATCH.to - 0.035, 0.024, HATCH.high - 0.038, HATCH.chamfer - 0.02);
  const inner = clipped(HATCH.from + 0.10, HATCH.to - 0.10, 0.079, HATCH.high - 0.092, HATCH.chamfer - 0.038);
  plate([b.edge, b.panelFace], outer, inner, (u, v, lip) => [-0.103 + lip * 0.008, v, u], INBOARD, 0.05);
  for (let y = 0.22; y < HATCH.high - 0.16; y += 0.22) {
    const cut = Math.max(0, HATCH.chamfer - y, y - HATCH.high + HATCH.chamfer);
    const span = HATCH.to - HATCH.from - 0.31 - 2 * cut;
    soft(b.insert, 0.030, 0.062, span, -0.107, y, z, 0.014, 2);
    cube(b.edge, 0.009, 0.016, span - 0.025, -0.124, y + 0.017, z);
  }
  finish(hinge, b, m, 'hatch-leaf');
  const pane = bin();
  face(pane, HATCH_OUTLINE, (u, v) => [HATCH.x - 0.006, v, u], INBOARD);
  const window = mesh(zone, pane, basic('#7F8A92'), 'razorcrest-hatch-window');
  window.userData.outside = 'window';
  window.visible = false;
  return { hinge, window };
}

function hatchLever(zone, b, m) {
  const [x, y, z] = LEVER;
  soft(b.frame, 0.073, 0.40, 0.252, x + 0.029, y + 0.018, z, 0.022, 2);
  soft(b.insert, 0.018, 0.35, 0.21, x - 0.011, y + 0.017, z, 0.007, 2);
  cube(b.hazard, 0.007, 0.06, 0.196, x - 0.024, y - 0.106, z);
  soft(b.edge, 0.034, 0.18, 0.029, x - 0.028, y + 0.012, z + 0.063, 0.011, 2);
  const pivot = new THREE.Group();
  pivot.position.set(x - 0.040, y - 0.02, z);
  zone.add(pivot);
  const arm = bins('steel redCase');
  turned(arm.steel, [-0.02, 0, -0.038], [-0.02, 0, 0.04], 0.027, 0.027, 0.007, 18);
  rod(arm.steel, [-0.02, 0, 0], [-0.02, 0.157, 0], 0.015, 8);
  turned(arm.redCase, [-0.0015, 0.155, 0], [-0.0925, 0.155, 0], 0.022, 0.026, 0.0115, 18);
  finish(pivot, arm, m, 'hatch-lever');
  cube(b.signal, 0.01, 0.024, 0.048, x - 0.035, y + 0.134, z + 0.071);
  hitBox(zone, 'razorcrest-hatch-lever', 0.16, 0.46, 0.27, x - 0.069, y + 0.021, z);
  sign(zone, 0.143, 0.031, (pen, w, h) => {
    pen.fillStyle = '#3A3730';
    pen.fillRect(0, 0, w, h);
    text(pen, 'HATCH', w / 2, h * 0.74, { align: 'center', color: '#D4C8AA', font: fitFont(pen, 'HATCH', w * 0.84, h * 0.63, 'monospace', 700) });
  }, { x: x - 0.023, y: y - 0.159, z, ry: -Math.PI / 2, ppm: 800 });
  return { pivot };
}

function corridorShell(b) {
  const roof = (x0, x1, z0, z1) => quad(b.skin, [[x0, CROOF, z0], [x1, CROOF, z0], [x1, CROOF, z1], [x0, CROOF, z1]], DOWN);
  quad(b.deck, [[-CW, 0, C0], [CW, 0, C0], [CW, 0, C1], [-CW, 0, C1]], UP);
  quad(b.worn, [[-0.38, 0.002, C0], [0.38, 0.002, C0], [0.38, 0.002, C1], [-0.38, 0.002, C1]], UP);
  roof(-CW, CW, C0, WELL.aft);
  roof(-CW, -WELL.x, WELL.aft, WELL.fore);
  roof(WELL.x, CW, WELL.aft, WELL.fore);
  roof(-CW, CW, WELL.fore, LADDER_WALL);
  quad(b.skin, [[-CW, 0, LADDER_WALL], [CW, 0, LADDER_WALL], [CW, CROOF, LADDER_WALL], [-CW, CROOF, LADDER_WALL]], BACK);
  const top = COCKPIT.floor - 0.012;
  const lining = [[-WELL.x, WELL.aft], [-WELL.x, WELL.fore], [WELL.x, WELL.fore], [WELL.x, WELL.aft]];
  for (let i = 0; i < lining.length; i += 1) {
    const [[x0, z0], [x1, z1]] = [lining[i], lining[(i + 1) % lining.length]];
    const n = [-(x0 + x1), 0, WELL.aft + WELL.fore - z0 - z1];
    // Just inside the cockpit's own collar, so the two never flicker through one another.
    const [ix, iz] = [n[0], n[2]].map((v) => Math.sign(v) * 0.003);
    quad(b.edge, [[x0 + ix, CROOF, z0 + iz], [x1 + ix, CROOF, z1 + iz], [x1 + ix, top, z1 + iz], [x0 + ix, top, z0 + iz]], n);
    block(b.frame, [(x0 + x1) / 2 - n[0] * 0.017, CROOF - 0.015, (z0 + z1) / 2 - n[2] * 0.017],
      [[x1 - x0, 0, z1 - z0], UP, n], [Math.hypot(x1 - x0, z1 - z0) / 2 + 0.02, 0.025, 0.019]);
  }
  for (const side of [-1, 1]) {
    const x = side * CW;
    quad(b.skin, [[x, 0, C0], [x, 0, LADDER_WALL], [x, CROOF, LADDER_WALL], [x, CROOF, C0]], [-side, 0, 0]);
    for (const z of [C0 + 0.24, 6.49, C1 - 0.20]) {
      cube(b.frame, 0.11, CROOF - 0.035, 0.10, side * (CW - 0.054), CROOF / 2, z);
      soft(b.edge, 0.022, 1.93, 0.032, side * (CW - 0.117), 1.0, z - 0.013, 0.009, 2);
    }
    for (const [z0, z1] of [[C0 + 0.34, 6.38], [6.65, 7.71]]) {
      cube(b.insert, 0.032, 0.74, z1 - z0, side * (CW - 0.02), 0.51, (z0 + z1) / 2);
      for (let i = 0; i < 8; i += 1) {
        block(b.frame, [side * (CW - 0.045), 0.215 + i * 0.084, (z0 + z1) / 2],
          [[side, 0.48, 0], [-side * 0.48, 1, 0], [0, 0, 1]], [0.025, 0.019, (z1 - z0) / 2 - 0.024]);
      }
      soft(b.edge, 0.06, 0.031, z1 - z0, side * (CW - 0.034), 0.902, (z0 + z1) / 2, 0.013, 2);
    }
    for (const y of [1.88, 1.96]) {
      turned(b.steel, [side * (CW - 0.08), y, C0 + 0.06], [side * (CW - 0.08), y, C1 - 0.06], 0.016, 0.016, 0.005, 16);
      for (const z of [C0 + 0.35, 6.58, 7.63]) soft(b.edge, 0.063, 0.045, 0.041, side * (CW - 0.071), y, z, 0.014, 2);
    }
  }
  const inlet = 6.34;
  soft(b.frame, 1.29, 0.069, 0.20, 0, CROOF - 0.034, inlet, 0.022, 2);
  cube(b.insert, 1.20, 0.025, 0.095, 0, CROOF - 0.066, inlet);
  for (const x of [-0.30, 0.30]) {
    quad(b.perforated, [[x - 0.256, CROOF - 0.080, inlet - 0.023], [x + 0.256, CROOF - 0.080, inlet - 0.023],
      [x + 0.256, CROOF - 0.080, inlet + 0.023], [x - 0.256, CROOF - 0.080, inlet + 0.023]], DOWN);
  }
}

function capsule(x, y, w, h) {
  const reach = (w - h) / 2;
  return [1, -1].flatMap((side) => Array.from({ length: 8 }, (_, i) => {
    const a = -Math.PI / 2 + Math.PI * (i / 7 + (side < 0 ? 1 : 0));
    return [x + side * reach + Math.cos(a) * h / 2, y + Math.sin(a) * h / 2];
  }));
}

function ladder(b) {
  const yTop = COCKPIT.floor - 0.012;
  const z = LADDER.z;
  const r = LADDER.rail;
  const shieldZ = LADDER_WALL - 0.018;
  const shield = clipped(-0.65, 0.65, 0.08, 2.03, 0.14);
  const panel = clipped(-0.617, 0.617, 0.103, 2.0, 0.124);
  plate([b.edge, b.panelFace], shield, panel, (u, v, lip) => [u, v, shieldZ - lip * 0.009], BACK, 0.04);
  for (const y of [0.38, 0.76, 1.12, 1.53]) {
    soft(b.frame, 1.19, 0.095, 0.022, 0, y, shieldZ - 0.0165, 0.01, 2);
    cube(b.edge, 1.02, 0.016, 0.018, 0, y + 0.044, shieldZ - 0.02);
  }
  for (const x of [-0.46, 0, 0.46]) {
    const y = 1.83;
    const lens = capsule(x, y, 0.249, 0.088);
    plate([b.frame, b.lensEdge], capsule(x, y, 0.318, 0.139), lens,
      (u, v, lip) => [u, v, LADDER_WALL - 0.035 - lip * 0.022], BACK, 0);
    plate([b.lensEdge, b.warm], lens, capsule(x, y, 0.23, 0.067),
      (u, v, lip) => [u, v, LADDER_WALL - 0.057 - lip * 0.005], BACK, 0);
  }
  for (const side of [-1, 1]) {
    const x = side * r;
    rod(b.steel, [x, 0.03, z], [x, yTop, z], 0.033, 18);
    soft(b.frame, 0.13, 0.038, 0.123, x, 0.019, z, 0.013, 2);
    soft(b.edge, 0.095, 0.043, 0.082, x, 0.042, z, 0.015, 2);
    for (const y of [0.34, 1.29, 1.97]) {
      turned(b.edge, [x, y - 0.025, z], [x, y + 0.025, z], 0.041, 0.041, 0.006, 18);
      cube(b.frame, 0.082, 0.07, LADDER_WALL - z + 0.008, x, y, (LADDER_WALL + z) / 2);
    }
    for (const yy of [0.29, 1.31]) {
      const x0 = side * 0.48;
      turned(b.pipe, [x0, yy - 0.045, C1 - 0.049], [x0, yy + 0.045, C1 - 0.049], 0.029, 0.029, 0.008);
    }
  }
  for (let y = 0.24; y < yTop - 0.09; y += 0.285) {
    rod(b.steel, [-r, y, z], [r, y, z], 0.025, 16);
    turned(b.pipe, [-r + 0.05, y, z], [r - 0.05, y, z], 0.0272, 0.0272, 0.002, 16);
  }
  // The loop and its junction box sit beside the ladder, outside the climbing line.
  soft(b.frame, 0.25, 0.34, 0.071, 0.52, 0.94, z + 0.033, 0.024, 2);
  soft(b.panelFace, 0.202, 0.255, 0.018, 0.52, 0.94, z - 0.0045, 0.008, 2);
  hose(b.rubber, [[0.44, 0.96, z - 0.045], [0.35, 1.09, z - 0.049], [0.39, 1.25, z - 0.043],
    [0.54, 1.30, z - 0.042], [0.67, 1.21, z - 0.054], [0.64, 1.01, z - 0.058]], 0.019, 12, 7);
  for (const x of [0.44, 0.62]) turned(b.steel, [x, 0.93, z - 0.046], [x, 1.00, z - 0.046], 0.026, 0.026, 0.006);
  for (const y of [0.86, 0.89, 0.92]) cube(b.edge, 0.116, 0.008, 0.009, 0.53, y, z - 0.018);
  cube(b.edge, 0.85, 0.011, 0.30, 0, 0.005, z - 0.20, ['-v']);
  for (let i = 0; i < 6; i += 1) cube(b.insert, 0.66, 0.004, 0.013, 0, 0.011, z - 0.32 + i * 0.048, ['-v']);
}

function controlBox(zone, m) {
  const [w, h] = BOX.size;
  const group = new THREE.Group();
  group.name = 'razorcrest-corridor-console';
  group.position.set(...BOX.at);
  group.rotation.y = -Math.PI / 2 - 0.31;
  zone.add(group);
  const b = bins('frame edge insert panelFace grille pilotWhite pilotBlue steel tell');
  soft(b.frame, w, h, 0.15, 0, 0, -0.078, 0.02, 2);
  const outer = clipped(-w / 2, w / 2, -h / 2, h / 2, 0.032);
  const inner = clipped(-w / 2 + 0.012, w / 2 - 0.012, -h / 2 + 0.012, h / 2 - 0.012, 0.026);
  plate([b.edge, b.panelFace], outer, inner, (u, v, lip) => [u, v, 0.032 - lip * 0.019], [0, 0, 1], 0.012);
  soft(b.edge, 0.257, 0.389, 0.016, -0.053, 0.024, 0.023, 0.007, 2);
  cube(b.grille, 0.242, 0.374, 0.01, -0.053, 0.024, 0.031);
  cube(b.insert, 0.102, 0.27, 0.011, 0.124, 0.083, 0.017);
  for (let row = 0; row < 4; row += 1) {
    const indicators = [[0.104, b.pilotWhite], [0.149, row < 2 ? b.pilotBlue : b.pilotWhite]];
    for (const [x, heap] of indicators) {
      const y = 0.161 - 0.063 * row;
      turned(b.edge, [x, y, 0.014], [x, y, 0.026], 0.019, 0.019, 0.004, 12);
      put(heap, new THREE.SphereGeometry(0.0135, 14, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(Math.PI / 2), x, y, 0.0255);
    }
  }
  for (const y of [-0.126, -0.147, -0.168, -0.189]) cube(b.grille, 0.068, 0.009, 0.011, 0.123, y, 0.021);
  for (const x of [-0.171, 0.171]) {
    for (const y of [-0.228, 0.229]) cube(b.steel, 0.016, 0.013, 0.011, x, y, 0.025);
  }
  for (const x of [-0.128, -0.076, -0.023, 0.029]) soft(b.edge, 0.029, 0.013, 0.01, x, -0.149, 0.034, 0.004, 1);
  cube(b.tell, 0.046, 0.018, 0.018, 0.126, 0.233, 0.022);
  finish(group, b, m, 'corridor-console');
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 437;
  sessionList(canvas.getContext('2d'), canvas.width, canvas.height, {}, 'BOUNTIES');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.227, 0.310), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.set(-0.053, 0.024, 0.037);
  screen.name = 'razorcrest-ladder-box';
  group.add(screen);
  return screen;
}

export function build({ zones }) {
  const zone = zones.hold;
  const m = finishes();
  const alcove = bins('deck worn skin frame insert panelFace edge steel pipe quilt cover cloth thread pouch tape rubber bowl throat perforated warm pilotWhite pilotBlue lamp signal hazard seal');
  alcoveShell(alcove);
  berth(alcove);
  nicheFittings(alcove);
  refresher(alcove);
  portReveal(alcove);
  const hung = hammock(zone, alcove, m);
  const door = hatchDoor(zone, m);
  const lever = hatchLever(zone, alcove, m);
  finish(zone, alcove, m, 'alcove');

  const corridor = bins('deck worn skin frame insert panelFace edge steel pipe rubber perforated warm lensEdge');
  corridorShell(corridor);
  ladder(corridor);
  const screen = controlBox(zone, m);
  finish(zone, corridor, m, 'corridor');
  hitBox(zone, 'razorcrest-ladder', 2 * LADDER.rail + 0.16, 1.86, 0.23, 0, 1.04, LADDER.z - 0.06);

  const light = new THREE.PointLight('#F7DDB6', LIGHT.alcove, 5.5, 1.5);
  light.name = 'razorcrest-alcove-pool';
  light.position.set(0.04, 1.94, 3.22);
  zone.add(light);
  const far = new THREE.PointLight('#BBBFC6', LIGHT.corridor, 3.5, 1.5);
  far.name = 'razorcrest-corridor-pool';
  far.position.set(-0.18, 1.86, LADDER.z - 0.55);
  zone.add(far);
  return { m, light, hung, door, lever, screen, drawn: null, last: null, want: false, sealed: false, raw: 0, hatch: 0, lit: true, clicks: { hatch: 0, lamp: 0 } };
}

const sealed = (drive) => drive?.outside === 'orbit' || (drive?.flight ?? 0) > 0;

export const controls = [
  {
    id: 'bunk-berth', part: 'razorcrest-bunk-berth', kind: 'seat', act: 'sit', label: 'Berth: sit on its edge',
    seat: { eye: [-1.0, 1.12, BERTH.from + 0.65], look: [2.0, 1.0, 2.65], stand: [-0.72, 0, BERTH.from + 0.65] },
  },
  {
    id: 'bunk-lamp', part: 'razorcrest-bunk-lamp', kind: 'switch', label: 'Strip lamps over the berth: on or off', seconds: 0.2,
    tip: (own) => (own && !own.lit ? 'Strip lamps over the berth: turn them up' : 'Strip lamps over the berth: turn them down'),
    move: (p, own, state) => {
      if (!own?.light || state.count === own.clicks.lamp) return;
      own.clicks.lamp = state.count;
      own.lit = !own.lit;
      own.m.lamp.color.copy(own.lit ? STRIP_ON : STRIP_OFF);
      own.light.intensity = LIGHT.alcove * (own.lit ? 1 : LOW);
    },
  },
  {
    id: 'alcove-hatch', part: 'razorcrest-hatch-lever', kind: 'lever', label: 'Side hatch: open it', seconds: 0.4,
    tip: (own) => (own?.sealed ? 'Side hatch: sealed in flight' : own?.occupied ? 'Side hatch: ramp occupied' : own?.want ? 'Side hatch: shut it' : 'Side hatch: open it'),
    move: (p, own, state) => {
      if (!own?.door || state.count === own.clicks.hatch) return;
      own.clicks.hatch = state.count;
      if (!own.sealed) own.want = !own.want;
    },
  },
  { id: 'corridor-bounties', part: 'razorcrest-ladder-box', kind: 'screen', act: 'sessions', label: 'Bounties: the sessions aboard', seconds: 0.4 },
  {
    id: 'hold-ladder-up', part: 'razorcrest-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb up to the cockpit',
    to: { at: LADDER.head, facing: Math.PI, seconds: 2.8, how: 'climb', from: [0, 1.3, LADDER.well.at[1]] },
  },
];

// Every frame: the hatch swings toward where its lever has it, held shut in flight and in orbit,
// the lever and its lamp following; the opening shows the hangar while it is open; the control
// box's list is redrawn when the sessions change and its tell-tale blinks while one waits on the
// owner; the hammock sways a little as the ship shakes.
export function idle(t, own, drive = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.sealed = sealed(drive);
  if (own.sealed) own.want = false;
  own.occupied = !own.sealed && own.hatch >= 0.97 && SIDE_ENTRY.occupied(drive.feet, drive.where);
  own.raw = own.want || own.occupied ? Math.min(1, own.raw + dt / OPEN_S) : Math.max(0, own.raw - dt / OPEN_S);
  if (own.sealed && (drive.flight ?? 0) > 0.5) own.raw = 0;
  own.hatch = ease(own.raw);
  own.door.hinge.rotation.z = -SWING * own.hatch;
  own.door.window.visible = own.hatch > 0.01;
  own.lever.pivot.rotation.x = -Math.PI * 0.75 * own.hatch;
  let colour = own.raw >= 1 ? GREEN : own.raw > 0 ? AMBER : RED;
  if (own.raw > 0 && own.raw < 1 && !blink(t, true)) colour = DIM;
  own.m.signal.color.copy(colour);
  own.m.tell.color.copy(blink(t, drive.cloister) ? RED : DIM);
  const key = sessionKey(drive);
  if (key !== own.drawn) {
    own.drawn = key;
    const map = own.screen.material.map;
    const canvas = map?.image;
    if (canvas?.getContext) {
      sessionList(canvas.getContext('2d'), canvas.width, canvas.height, drive, 'BOUNTIES');
      map.needsUpdate = true;
    }
  }
  own.hung.rotation.z = 0.05 * (drive.shake ?? 0) * Math.sin(t * 6.1);
}
