// Exterior mechanisms. The skin and the mechanisms meet at the stations in plan.js.
import { THREE, canvasTex, glow, std } from '../../../storyboard/rig.js';
import { ground, leg } from '../stock.js';
import { BASE, CHARGE_BAY, DOOR, ENGINES, FOOT, GUNS, LEGS, RAMP, WING, fuselage, zAt } from './plan.js';
import { ENGINE, LAMP, bin, block, cube, hullSkins, lit, mesh, quad, unit } from './kit.js';

const RA = Math.PI / 2;
const TAU = Math.PI * 2;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const BACK = [0, -1, 0];
const ENTRY = [0, 0, -1];
const O = [0, 0, 0];

const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const clamp = (k) => Math.max(0, Math.min(1, k));

function group(g, name, at = O) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(...at);
  g.add(part);
  return part;
}

function triangle(into, a, b, c, facing) {
  const corners = dot(cross(sub(b, a), sub(c, a)), facing) >= 0 ? [a, b, c] : [a, c, b];
  for (const p of corners) {
    into.position.push(...p);
    into.normal.push(...facing);
    into.uv.push(0, 0);
  }
}

function face(into, loop, normal) {
  for (let i = 1; i + 1 < loop.length; i += 1) triangle(into, loop[0], loop[i], loop[i + 1], normal);
}

function band(into, from, to, normals, endNormals = normals, closed = true) {
  for (let i = 0; i < from.length - (closed ? 0 : 1); i += 1) {
    const j = (i + 1) % from.length;
    const ns = [normals[i], normals[j], endNormals[j], endNormals[i]];
    quad(into, [from[i], from[j], to[j], to[i]], ns.reduce(add, O), undefined, ns);
  }
}

// A stepped radial section, running out along the solid's outer wall then in across its face.
function turn(into, origin, axis, profile, sides) {
  const w = unit(axis);
  const u = unit(cross(w, Math.abs(w[1]) > 0.9 ? X : Y));
  const v = cross(u, w);
  const rim = Array.from({ length: sides }, (_, i) => {
    const a = (i * TAU) / sides;
    return add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
  });
  const ring = (h, r) => rim.map((n) => add(add(origin, mul(w, h)), mul(n, r)));
  for (let i = 1; i < profile.length; i += 1) {
    const [h0, r0] = profile[i - 1];
    const [h1, r1] = profile[i];
    if (!r0 || !r1) {
      face(into, r0 ? ring(h0, r0) : ring(h1, r1), mul(w, r0 ? 1 : -1));
      continue;
    }
    const normals = rim.map((n) => unit(add(mul(n, h1 - h0), mul(w, r0 - r1))));
    band(into, ring(h0, r0), ring(h1, r1), normals);
  }
}

function shaft(into, a, b, radius, sides = 8) {
  turn(into, a, sub(b, a), [[0, radius], [Math.hypot(...sub(b, a)), radius]], sides);
}

function beam(into, a, b, width, depth) {
  const along = unit(sub(b, a));
  const side = unit(cross(along, Math.abs(along[2]) > 0.9 ? X : Z));
  block(into, mix(a, b, 0.5), [side, along, cross(side, along)], [width / 2, Math.hypot(...sub(b, a)) / 2, depth / 2]);
}

const steel = std('#7F7B70', { rough: 0.56, metal: 0.25, flat: false });
const edge = std('#565550', { rough: 0.68, metal: 0.22, flat: false, emissive: '#4B4941', ei: 0.16 });
const gunmetal = std('#5C5E5C', { rough: 0.52, metal: 0.39, flat: false, emissive: '#474B4D', ei: 0.29 });
const soot = std('#2C2825', { rough: 0.91, emissive: '#27221F', ei: 0.23 });
const hotLens = lit('#FF4527');
const cabinLens = lit('#FFE7C2');

// Wing skins and aft service plates share a panel atlas. Relief at the louvers and fasteners
// is painted into the atlas so every bank retains its own edges in oblique lighting.
const servicePlates = new Map();
function servicePlate(style = 'grille') {
  if (servicePlates.has(style)) return servicePlates.get(style);
  const map = canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#484642';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#252523';
    pen.fillRect(7, 7, w - 14, h - 14);
    const colour = pen.createLinearGradient(0, 10, 0, h - 13);
    colour.addColorStop(0, '#7E796E');
    colour.addColorStop(1, '#4A4842');
    pen.fillStyle = colour;
    pen.fillRect(11, 11, w - 22, h - 22);
    for (const x of [18, w - 21]) {
      for (const y of [18, h - 22]) {
        pen.fillStyle = '#262421';
        pen.fillRect(x, y, 5, 5);
        pen.fillStyle = '#AAA397';
        pen.fillRect(x, y, 4, 1);
      }
    }
    if (style === 'perforated') {
      for (let y = 36; y < 101; y += 13) for (const x of [75, 128, 181]) {
        pen.fillStyle = '#A29A8A';
        pen.beginPath();
        pen.ellipse(x, y + 1, 15, 6, 0, 0, TAU);
        pen.fill();
        pen.fillStyle = '#191818';
        pen.beginPath();
        pen.ellipse(x, y, 11, 4, 0, 0, TAU);
        pen.fill();
      }
    } else for (const [x, wide] of [[28, 66], [105, 66], [182, 46]]) {
      pen.fillStyle = '#242320';
      pen.fillRect(x - 4, 31, wide + 8, 70);
      for (let y = 35; y < 97; y += 9) {
        pen.fillStyle = '#615D55';
        pen.fillRect(x, y, wide, 3);
        pen.fillStyle = '#111211';
        pen.fillRect(x, y + 3, wide, 4);
      }
    }
    for (const x of [104, 111, 118]) {
      pen.fillStyle = '#A14435';
      pen.fillRect(x, 17, 4, 7);
    }
    for (let i = 0; i < 28; i += 1) {
      pen.fillStyle = i % 2 ? '#928B7D' : '#383731';
      pen.fillRect(11 + ((i * 79) % 233), 11 + ((i * 29) % 106), 1 + (i % 5), 1);
    }
  });
  const plateMaterial = std('#FFFFFF', { rough: 0.81, metal: 0.07 });
  plateMaterial.map = map;
  plateMaterial.emissive.set('#B7AFA1');
  plateMaterial.emissiveMap = map;
  plateMaterial.emissiveIntensity = 0.3;
  servicePlates.set(style, plateMaterial);
  return plateMaterial;
}

///////////////
// Wing roots and tip mounts
///////////////

function socket(s, { skin, well, hardware, bare, pin }) {
  const base = [s * WING.pivot[0], WING.pivot[1], WING.pivot[2]];
  const flange = add(base, [0, 0.17, 0]);
  const out = [s, 0, 0];
  const r = WING.ring;
  turn(skin, flange, out, [[-1.2, r * 0.97], [-0.55, r * 1.08], [0.04, r * 1.075], [0.29, r], [0.47, r * 0.88]], 24);
  turn(well, flange, out, [[0.47, r * 0.88], [0.24, r * 0.81], [-0.82, r * 0.67], [-0.9, 0]], 14);
  turn(hardware, base, out, [[-0.8, 0.72], [0.14, 0.56], [0.31, 0.51], [0.31, 0.32]], 10);

  // The white sleeve and its gland sit off the blade chord, clear of the moving yoke.
  const head = add(base, [s * 0.21, 1.06, 1.12]);
  const mid = add(base, [s * 0.72, -0.36, 1.46]);
  const shoe = add(base, [s * 0.92, -0.69, 1.51]);
  turn(bare, head, sub(mid, head), [[0, 0.15], [0.16, 0.22], [0.26, 0.17], [0.68, 0.17], [0.71, 0.21], [0.78, 0.17],
    [1.12, 0.17], [1.2, 0.22], [1.3, 0.09]], 8);
  shaft(pin, mix(head, mid, 0.67), mid, 0.084);
  shaft(hardware, add(head, [-s * 0.18, 0, 0]), add(head, [s * 0.18, 0, 0]), 0.22);
  beam(hardware, mid, shoe, 0.32, 0.26);
  const elbow = add(base, [s * 0.91, -0.7, 0.96]);
  beam(hardware, shoe, elbow, 0.28, 0.20);
  beam(hardware, elbow, add(base, [s * 0.41, -0.37, 0.43]), 0.22, 0.17);
  turn(pin, add(shoe, [-s * 0.14, 0, 0]), out, [[0, 0.21], [0.29, 0.21], [0.36, 0.13], [0.36, 0]], 8);
  beam(hardware, add(base, [-s * 0.67, -0.87, -1.04]), add(base, [-s * 0.65, 0.9, -1.04]), 0.22, 0.13);
}

function wingSockets(g, skins) {
  const bins = { skin: bin(), well: bin(), hardware: bin(), bare: bin(), pin: bin() };
  for (const s of [-1, 1]) socket(s, bins);
  const { skin, well, hardware, bare, pin } = bins;
  mesh(g, skin, skins.housing, 'wing-arch');
  mesh(g, well, soot, 'wing-recess');
  mesh(g, hardware, edge, 'wing-clevis');
  mesh(g, bare, skins.strut, 'wing-piston-sleeves');
  mesh(g, pin, steel, 'wing-pins');
}

function blade(g, s, paint) {
  const pivot = [s * WING.pivot[0], WING.pivot[1], WING.pivot[2]];
  const wing = group(g, s > 0 ? 'wing-port' : 'wing-starboard', pivot);
  const slab = group(wing, 'wing-blade', [0, -0.63, 0]);
  const skin = bin();
  const rails = bin();
  const grille = bin();
  const { chord, thick } = WING;
  const root = WING.span[0] - WING.pivot[0];
  const end = WING.span[1] - WING.pivot[0];
  const out = [s, 0, 0];

  // A tapered, chamfered slab with an unbroken side profile and a narrow box cap.
  const section = (x, h, d) => [[-h, -d + 0.13], [-h, d - 0.13], [-h + 0.12, d], [h - 0.12, d], [h, d - 0.13], [h, -d + 0.13], [h - 0.12, -d], [-h + 0.12, -d]].map(([y, z]) => [s * x, y, z]);
  const sections = [section(root + 0.18, thick * 0.38, chord * 0.45), section(root + 0.92, thick / 2, chord / 2),
    section(end - 0.46, thick * 0.43, chord * 0.41), section(end - 0.19, thick * 0.51, chord * 0.43)];
  for (let i = 0; i + 1 < sections.length; i += 1) {
    for (let k = 0; k < 8; k += 1) {
      const j = (k + 1) % 8;
      const corners = [sections[i][k], sections[i][j], sections[i + 1][j], sections[i + 1][k]];
      const sum = corners.reduce(add, O);
      quad(skin, corners, [0, sum[1], sum[2]]);
    }
  }
  const pin = [s * 0.24, 0.63, 0];
  const fork = [s * (root + 0.23), 0, 0];
  turn(rails, pin, sub(fork, pin), [[0, 0.29], [0.61, 0.3], [Math.hypot(...sub(fork, pin)), 0.23]], 10);
  cube(skin, [s * (root + 0.22), 0, 0], [0.42, thick * 1.1, chord * 0.71]);
  const cap = section(end, thick * 0.35, chord * 0.37);
  band(rails, sections.at(-1), cap, cap.map(([, y, z]) => unit([s * 0.42, y * 3, z * 0.53])));
  quad(grille, [[s * end, -0.18, -0.83], [s * end, -0.18, 0.83], [s * end, 0.18, 0.83], [s * end, 0.18, -0.83]], out);
  for (const y of [1, -1]) {
    const x0 = root + 0.92;
    for (const z of [-0.62, 0.62]) {
      const liner = (x, dz, lift) => {
        const height = thick * (0.5 - (0.07 * (x - x0)) / (end - 0.46 - x0));
        return [s * x, y * (height + lift), z + dz];
      };
      quad(grille, [liner(x0, -0.35, 0.01), liner(end - 0.48, -0.35, 0.01), liner(end - 0.48, 0.35, 0.01), liner(x0, 0.35, 0.01)], [0, y, 0]);
      const a = liner(x0, Math.sign(z) * 0.3, 0.02);
      const b = liner(end - 0.46, Math.sign(z) * 0.3, 0.02);
      const edge = [0, 0, 0.043];
      quad(rails, [sub(a, edge), sub(b, edge), add(b, edge), add(a, edge)], [0, y, 0]);
    }
  }
  mesh(slab, skin, paint, 'wing-skin');
  mesh(slab, rails, edge, 'wing-rails');
  mesh(slab, grille, servicePlate(), 'wing-grilles');
  return wing;
}

function tipMounts(g) {
  const sockets = bin();
  const metal = bin();
  const muzzles = bin();
  const { mount, ball, barrels, long } = GUNS;
  for (const s of [-1, 1]) {
    const p = [s * mount[0], mount[1], mount[2]];
    turn(sockets, add(p, [-s * 0.63, 0, 0]), [s, 0, 0], [[0, 0.57], [0.22, 0.54], [0.43, 0.49], [0.54, 0.37]], 14);
    const rings = Array.from({ length: 5 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return [ball * (1 - Math.cos(a)), i === 4 ? 0 : ball * Math.sin(a)];
    });
    turn(metal, add(p, [0, -ball, 0]), Y, rings, 10);
    turn(sockets, add(p, [0, ball - 0.075, 0]), Y, [[0, 0.28], [0.145, 0.27], [0.245, 0.22], [0.245, 0]], 12);
    for (const z of [-barrels, barrels]) {
      const throat = add(p, [0, ball + 0.22, z]);
      const l = long - 0.22;
      turn(metal, throat, Y, [[0, 0.103], [l * 0.24, 0.103], [l * 0.33, 0.058], [l * 0.9, 0.058], [l * 0.93, 0.081], [l, 0.081], [l, 0.046]], 6);
      turn(muzzles, throat, Y, [[l - 0.085, 0.041], [l - 0.085, 0]], 7);
    }
  }
  mesh(g, sockets, edge, 'cannon-trunnions');
  mesh(g, metal, gunmetal, 'cannon-barrels');
  mesh(g, muzzles, soot, 'cannon-bores');
}

///////////////
// Landing legs
///////////////

function landingLeg(g, { root, foot }, s, index) {
  const mount = [s * root[0], root[1], root[2]];
  const down = [s * foot[0], 0, foot[2]];
  const base = leg(g, mount);
  base.name = 'leg';
  const hip = group(base, 'landing-hip', mount);
  const strut = group(base, 'landing-strut');
  const brace = group(base, 'landing-brace');
  const pad = group(base, 'landing-shoe');

  const brackets = bin();
  const sleeve = bin();
  const rod = bin();
  const shoe = bin();
  const pin = bin();
  cube(brackets, [-s * 0.21, 0.04, 0], [0.65, 0.43, 0.64]);
  shaft(brackets, [0, 0, -0.29], [0, 0, 0.29], 0.26, 5);
  mesh(hip, brackets, edge, 'hip-clevis');

  turn(sleeve, O, Y, [[0, 0.29], [0.16, 0.29], [0.20, 0.25], [0.49, 0.25], [0.55, 0.29], [0.77, 0.27]], 6);
  shaft(rod, [0, 0.35, 0], [0, 1, 0], 0.145, 6);
  const jacket = mesh(strut, sleeve, edge, 'strut-sleeve');
  mesh(strut, rod, edge, 'strut-rod');

  const link = bin();
  turn(link, O, Y, [[0, 0.11], [0.52, 0.11], [0.58, 0.075], [1, 0.075]], 5);
  mesh(brace, link, gunmetal, 'drag-link');

  const shoeLoop = (y, w, d) => [[-w, -d * 0.58], [-w * 0.61, -d], [w * 0.61, -d], [w, -d * 0.58], [w, d * 0.58], [w * 0.61, d], [-w * 0.61, d], [-w, d * 0.58]].map(([x, z]) => [x, y, z]);
  const sole = shoeLoop(0, FOOT * 0.81, FOOT * 0.65);
  const rim = shoeLoop(0.09, FOOT * 0.95, FOOT * 0.8);
  const lid = shoeLoop(0.16, FOOT * 0.84, FOOT * 0.69);
  const normals = rim.map(([x, , z]) => unit([x, 0.3, z]));
  band(shoe, sole, rim, normals);
  band(shoe, rim, lid, normals);
  face(shoe, lid, Y);
  const clevis = bin();
  for (const z of [-0.2, 0.2]) cube(clevis, [0, 0.225, z], [0.44, 0.21, 0.14], ['-v']);
  turn(pin, [0, 0.31, -0.28], Z, [[0, 0], [0, 0.13], [0.56, 0.13], [0.56, 0]], 6);
  mesh(pad, shoe, gunmetal, 'shoe-sole');
  mesh(pad, clevis, edge, 'ankle-clevis');
  mesh(pad, pin, gunmetal, 'ankle-pin');

  const up = new THREE.Vector3(...Y);
  const direction = new THREE.Vector3();
  const anchor = add(mount, [-s * 0.46, -0.26, index === 0 ? 0.66 : -0.58]);
  function linkBetween(part, a, b) {
    part.position.set(...a);
    direction.set(...sub(b, a));
    part.scale.y = direction.length();
    part.quaternion.setFromUnitVectors(up, direction.normalize());
  }
  base.userData.gear.fold = (k) => {
    const t = clamp(k);
    // Swing the shoe in under the hip. The rod nests into its sleeve while the drag link
    // swings about its inboard attachment. The shoe tips into the well last.
    const pocket = add(mount, [-s * 1.08, -0.38, index === 0 ? 0.45 : -0.36]);
    const at = mix(down, pocket, t);
    at[1] += Math.sin(t * Math.PI) * 0.48;
    pad.position.set(...at);
    pad.rotation.z = s * RA * t * t;
    direction.set(0, 0.31, 0).applyQuaternion(pad.quaternion);
    const ankle = add(at, direction.toArray());
    linkBetween(strut, mount, ankle);
    jacket.scale.y = Math.min(2.18 / strut.scale.y, 1.4);
    linkBetween(brace, anchor, mix(mount, ankle, 0.52));
    base.visible = t < 0.995;
  };
  base.userData.gear.fold(0);
}

///////////////
// Boarding assembly
///////////////

function ramp(g, skins) {
  const plate = group(g, 'ramp', RAMP.hinge);
  const frame = bin();
  const closedFace = bin();
  const treads = bin();
  const tread = bin();
  const grips = bin();
  const lampSeats = bin();
  const lamps = bin();
  const { wide, long, half } = RAMP;
  const w = wide / 2;
  const y0 = -0.12;
  const y1 = -0.024;

  // The underside is the quiet face of the stowed plate. The tread meets the sill at y=0
  // and tapers to a thin lip at the deck, with shallow lamps outside the walkable width.
  const corners = (y, endY) => [[-w, y, 0], [w, y, 0], [w, endY, -long], [-w, endY, -long]];
  const below = corners(y0, y1);
  const above = corners(0, 0);
  quad(frame, below, BACK);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const side = add(below[i], below[j]);
    quad(frame, [below[i], below[j], above[j], above[i]], [side[0], 0, i === 0 ? 1 : side[2]]);
  }
  quad(closedFace, corners(-0.006, -0.006), Y);
  quad(tread, above, Y);
  const toe = -long + 0.1;
  cube(treads, [0, 0.001, toe], [2 * w, 0.032, 0.16], ['-v']);
  for (let i = 0; i < 24; i += 1) {
    const z = -0.27 - ((long - 0.61) * i) / 23;
    quad(grips, [[-half, 0.003, z], [half, 0.003, z], [half, 0.016, z - 0.03], [-half, 0.016, z - 0.03]], Y);
    quad(treads, [[-half, 0.016, z - 0.03], [half, 0.016, z - 0.03], [half, 0.003, z - 0.072], [-half, 0.003, z - 0.072]], Y);
  }
  for (const s of [-1, 1]) {
    const x = s * (half + 0.13);
    cube(treads, [s * (w - 0.045), 0.01, -long / 2], [0.09, 0.058, long - 0.1], ['-v']);
    cube(grips, [x, 0.002, -long / 2], [0.25, 0.016, long - 0.26], ['-v']);
    for (let i = 0; i < 10; i += 1) {
      const p = [x, 0.01, -0.34 - ((long - 0.64) * i) / 9];
      turn(lampSeats, p, Y, [[0.009, 0.088], [0.009, 0]], 6);
      turn(lamps, p, Y, [[0.014, 0.054], [0.014, 0]], 6);
    }
  }
  mesh(plate, frame, skins.rim, 'ramp-shell');
  mesh(plate, closedFace, skins.body, 'ramp-stowed-skin');
  // Flight stows the tread fittings and their point lenses into the plate.
  const fittings = group(plate, 'ramp-lamps');
  mesh(fittings, tread, skins.tread, 'ramp-tread');
  mesh(fittings, grips, edge, 'ramp-grip-bars');
  mesh(fittings, treads, skins.wing, 'ramp-tread-hardware');
  mesh(fittings, lampSeats, skins.dark, 'ramp-lamp-bezels');
  mesh(fittings, lamps, cabinLens, 'ramp-lenses');
  plate.rotation.x = -RAMP.down;
  return plate;
}

function doorway(g, skins) {
  const door = group(g, 'door');
  const { sill, half, high, z } = DOOR;
  const shut = bin();
  const panels = bin();
  cube(shut, [0, sill + high / 2, z + 0.08], [2 * half + 0.13, high + 0.06, 0.11]);
  cube(shut, [0, sill + high * 0.5, z + 0.013], [0.095, high, 0.07], ['+w']);
  for (const s of [-1, 1]) {
    for (const y of [sill + 0.5, sill + 1.55]) cube(panels, [s * 0.43, y, z + 0.014], [0.68, 0.86, 0.055], ['+w', '+v', '-v']);
  }
  mesh(door, shut, skins.dark, 'door-leaf');
  mesh(door, panels, servicePlate(), 'door-service-panels');

  const hood = bin();
  const guides = bin();
  const rams = bin();
  const amber = bin();
  const red = bin();
  const threshold = bin();
  const p = (radius, a, depth) => [radius * Math.cos(a), sill + high - 0.11 + radius * 0.42 * Math.sin(a), z + depth];
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 12;
    const b = ((i + 1) * Math.PI) / 12;
    quad(hood, [p(1.66, a, 0.11), p(1.66, b, 0.11), p(1.19, b, -0.38), p(1.19, a, -0.38)], [Math.cos((a + b) / 2), 1, 0]);
    quad(hood, [p(1.19, a, -0.38), p(1.19, b, -0.38), p(0.92, b, -0.41), p(0.92, a, -0.41)], ENTRY);
    quad(guides, [p(0.92, a, -0.41), p(0.92, b, -0.41), p(0.9, b, 0.07), p(0.9, a, 0.07)], [0, -1, 0]);
  }
  for (const s of [-1, 1]) {
    const jamb = [[s * 0.94, sill, z - 0.2], [s * 0.92, sill + high, z - 0.41],
      [s * 1.2, sill + high, z - 0.38], [s * 1.56, sill + 0.23, z - 0.78]];
    quad(hood, jamb, ENTRY);
    quad(hood, [jamb[1], jamb[0], [s * 0.9, sill, z + 0.1], [s * 0.9, sill + high, z + 0.1]], [-s, 0, 0]);
    cube(guides, [s * (half + 0.035), sill + high / 2, z + 0.055], [0.065, high + 0.06, 0.15], ['+w']);
    const x = s * 1.06;
    shaft(rams, [x, sill + 0.22, z - 0.32], [x, sill + 1.26, z - 0.32], 0.04, 6);
    cube(guides, [s * (half + 0.045), sill + 0.98, z + 1.0], [0.09, 1.96, 1.94], ['+w']);
    cube(threshold, [s * 0.61, sill + high - 0.16, z + 0.45], [0.065, 0.05, 0.52], ['+v']);
    for (const y of [0.45, 1.06, 1.7]) {
      const p = [x, sill + y, z - 0.316];
      cube(guides, p, [0.15, 0.145, 0.076], ['+w']);
      turn(red, p, ENTRY, [[0.04, 0.039], [0.04, 0]], 6);
    }
    for (const d of [0.52, 1.32, 1.84]) {
      cube(guides, [s * (half + 0.012), sill + 0.98, z + d], [0.044, 1.96, 0.055], ['+w']);
    }
    const xx = s * 0.81;
    quad(threshold, [[xx, sill + 1.37, z + 0.82], [xx, sill + 1.37, z + 1.2],
      [xx, sill + 1.46, z + 1.2], [xx, sill + 1.46, z + 0.82]], [-s, 0, 0]);
  }
  cube(guides, [0, sill + high + 0.044, z - 0.426], [0.88, 0.13, 0.07], ['+w']);
  for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) {
    turn(amber, [x, sill + high + 0.036, z - 0.462], ENTRY, [[0, 0.047], [0, 0]], 8);
  }
  mesh(g, hood, skins.housing, 'boarding-hood');
  mesh(g, guides, skins.dark, 'boarding-guides');
  mesh(g, rams, steel, 'boarding-rams');
  mesh(g, amber, lit(LAMP.orange), 'boarding-header');
  mesh(g, red, hotLens, 'boarding-status-lamps');
  const vestibule = bin();
  const ceiling = bin();
  cube(vestibule, [0, sill + high / 2, z + 3.7], [1.8, high, 0.08], ['+w']);
  cube(vestibule, [0, sill - 0.035, z + 1.85], [1.8, 0.07, 3.7], ['-v']);
  quad(ceiling, [[-0.91, sill + high + 0.025, z - 0.42], [0.91, sill + high + 0.025, z - 0.42],
    [0.91, sill + high, z + 0.1], [-0.91, sill + high, z + 0.1]], BACK);
  quad(ceiling, [[-0.91, sill + high, z + 0.1], [0.91, sill + high, z + 0.1],
    [0.91, sill + high - 0.12, z + 3.69], [-0.91, sill + high - 0.12, z + 3.69]], BACK);
  for (const depth of [0.7, 1.52, 2.65]) {
    const far = depth >= 2;
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 6;
      const b = (i + 1) * Math.PI / 6;
      const lip = (k, r) => [r * Math.cos(k), sill + high - 0.42 + r * 0.39 * Math.sin(k), z + depth];
      quad(vestibule, [lip(a, 0.87), lip(b, 0.87), lip(b, 0.73), lip(a, 0.73)], ENTRY);
    }
    cube(threshold, [0, sill + high - 0.22, z + depth - 0.075], [far ? 0.27 : 0.38, 0.045, 0.10], ['+v']);
  }
  mesh(g, threshold, cabinLens, 'boarding-recess-lights');
  mesh(g, ceiling, skins.dark, 'boarding-passage-ceiling');
  mesh(g, vestibule, skins.back, 'boarding-machinery-recess');
  return door;
}

///////////////
// Aft engines and service fittings
///////////////

// A slot profile lying in the back face, with rounded ends along x.
function capsule(z, half, radius, y, steps) {
  const dirs = [];
  const loop = [];
  for (const s of [1, -1]) {
    for (let i = 0; i <= steps; i += 1) {
      const a = -s * RA + (i * Math.PI) / steps;
      const n = [Math.cos(a), 0, Math.sin(a)];
      dirs.push(n);
      loop.push([s * (half - radius) + n[0] * radius, y, z + n[2] * radius]);
    }
  }
  return { loop, dirs };
}

function cowl(into, trim, lining, z, half, r, [shoulder, lip, throat], steps) {
  const top = capsule(z, half + 0.13, r + 0.13, shoulder, steps);
  const rim = capsule(z, half + 0.12, r + 0.12, lip + 0.055, steps);
  const bevel = capsule(z, half + 0.03, r + 0.03, lip, steps);
  const mouth = capsule(z, half - 0.025, r - 0.025, lip + 0.014, steps);
  const floor = capsule(z, half - 0.075, r - 0.075, throat, steps);
  band(into, top.loop, rim.loop, top.dirs);
  band(into, rim.loop, bevel.loop, rim.dirs.map((n) => unit(add(n, BACK))));
  band(trim, bevel.loop, mouth.loop, bevel.dirs.map(() => BACK));
  band(lining, mouth.loop, floor.loop, mouth.dirs.map((n) => mul(n, -1)));
  return floor.loop;
}

function engines(g, skins) {
  const rear = group(g, 'rear-engines');
  const mount = bin();
  const lining = bin();
  const ribs = bin();
  const tier = bin();
  const rings = bin();
  const faceplate = bin();
  const bolts = bin();
  const hot = bin();
  const colour = [];
  const light = (k, draw) => {
    const from = hot.position.length;
    draw();
    for (let i = from; i < hot.position.length; i += 3) colour.push(k, k, k);
  };

  const { slot, nozzles, fitting } = ENGINES;
  const sz = zAt(slot.u);
  const nz = zAt(nozzles.u);
  const slotBed = cowl(mount, tier, lining, sz, slot.half, slot.wide / 2, [BASE, 0.27, 0.487], 5);
  light(0.94, () => face(hot, slotBed, BACK));

  // Each rib wraps from wall to wall in front of the hot emitter.
  for (let i = -12; i <= 12; i += 1) {
    const x = i * 0.165;
    const end = Math.max(0, Math.abs(x) - (slot.half - slot.wide / 2));
    const z = Math.sqrt(0.36 ** 2 - end ** 2);
    quad(ribs, [[x - 0.024, 0.375, sz - z], [x + 0.024, 0.375, sz - z], [x + 0.018, 0.375, sz + z], [x - 0.018, 0.375, sz + z]], BACK);
    quad(tier, [[x - 0.024, 0.375, sz - z], [x - 0.024, 0.375, sz + z], [x - 0.024, 0.432, sz + z], [x - 0.024, 0.432, sz - z]], [-1, 0, 0]);
  }

  const r = nozzles.r;
  const tray = cowl(mount, tier, lining, nz, nozzles.x + r + 0.25, r + 0.37, [BASE, 0.265, 0.534], 5);
  face(lining, tray, BACK);
  for (const s of [-1, 1]) {
    const a = [s * nozzles.x, 0.532, nz];
    turn(mount, a, BACK, [[0, r + 0.16], [0.21, r + 0.15], [0.277, r + 0.08], [0.277, r]], 16);
    turn(lining, a, BACK, [[0.277, r], [0.18, r * 0.84], [0.1, r * 0.76]], 18);
    turn(rings, a, BACK, [[0.193, r * 0.85], [0.198, r * 0.78], [0.166, r * 0.69]], 16);
    light(0.83, () => turn(hot, a, BACK, [[0.159, r * 0.76], [0.145, r * 0.65]], 16));
    light(0.34, () => turn(hot, a, BACK, [[0.145, r * 0.65], [0.124, r * 0.51]], 16));
    light(0.96, () => turn(hot, a, BACK, [[0.127, r * 0.51], [0.127, 0]], 16));
    cube(tier, [s * 0.52, 0.427, nz], [0.3, 0.1, 1.24], ['+v']);
  }
  cube(faceplate, [0, 0.441, nz + 0.03], [0.68, 0.14, 1.6], ['+v']);
  cube(tier, [0, 0.443, nz - 1.64], [1.4, 0.155, 1.8], ['+v']);
  cube(faceplate, [0, 0.364, nz - 1.65], [0.96, 0.046, 1.49], ['+v']);
  for (const s of [-1, 1]) {
    const a = [s * 0.86, 0.38, nz - 0.56];
    const b = [s * 1.03, 0.39, nz - 0.81];
    const c = [s * 1.03, 0.41, nz - 2.36];
    shaft(bolts, a, b, 0.058, 6);
    shaft(bolts, b, c, 0.058, 6);
    cube(faceplate, [s * 3.05, 0.348, nz + 0.25], [0.77, 0.14, 1.68], ['+v']);
    const outer = [[s * 1.12, 0.33, zAt(fitting.u) - 0.32], [s * 1.68, 0.36, zAt(3.12)],
      [s * 2.58, 0.44, sz + 0.57], [s * 2.67, 0.34, sz - 0.39], [s * 3.05, 0.37, nz + 0.74]];
    outer.slice(1).forEach((p, i) => shaft(bolts, outer[i], p, 0.084, 5));
    cube(tier, [s * 2.98, 0.43, (sz + nz) / 2], [0.8, 0.24, 2.44], ['+v']);
    cube(tier, [s * 2.9, 0.47, sz + 0.92], [0.97, 0.15, 0.58], ['+v']);
    cube(faceplate, [s * 2.9, 0.368, sz + 0.96], [0.69, 0.08, 0.43], ['+v']);
  }

  const z = (sz + nz) / 2 + 0.07;
  cube(faceplate, [-1.61, 0.357, z], [1.31, 0.29, 0.94], ['+v']);
  cube(faceplate, [1.58, 0.372, z], [1.19, 0.26, 0.97], ['+v']);
  const perforated = bin();
  for (const x of [-2.47, 2.43]) {
    cube(perforated, [x, 0.402, z], [0.27, 0.18, 0.96], ['+v']);
  }
  const red = bin();
  quad(red, [[-0.94, 0.531, z - 0.36], [0.91, 0.531, z - 0.36], [0.91, 0.531, z + 0.36], [-0.94, 0.531, z + 0.36]], BACK);
  for (const offset of [-0.383, 0.383]) {
    cube(tier, [-0.02, 0.372, z + offset], [1.94, 0.33, 0.105], ['+v']);
    shaft(bolts, [-0.94, 0.42, z + offset * 0.68], [0.13, 0.46, z + offset * 0.55], 0.044, 5);
  }
  for (const [x, radius] of [[-0.68, 0.17], [-0.27, 0.11]]) {
    turn(bolts, [x, 0.512, z], BACK, [[0, radius], [0.11, radius * 0.91], [0.11, radius * 0.57]], 8);
    turn(red, [x, 0.47, z], BACK, [[0, radius * 0.55], [0, 0]], 8);
  }
  const yellow = bin();
  turn(bolts, [0.35, 0.44, z], BACK, [[0, 0.27], [0.108, 0.25], [0.108, 0.17]], 10);
  turn(yellow, [0.35, 0.353, z], BACK, [[0, 0.16], [0, 0]], 10);

  const disc = [0, BASE, zAt(fitting.u)];
  const d = fitting.r * 1.12;
  turn(mount, disc, BACK, [[0.01, d * 1.2], [0.12, d * 1.15], [0.18, d * 1.08], [0.18, d * 0.95], [0.136, d * 0.91]], 18);
  turn(faceplate, disc, BACK, [[0.135, d * 0.91], [0.135, 0.32]], 18);
  turn(tier, disc, BACK, [[0.14, 0.32], [0.2, 0.29], [0.2, 0.17], [0.2, 0]], 12);
  cube(bolts, [0, 0.311, disc[2]], [d * 2.22, 0.07, 0.115], ['+v']);
  for (const x of [-0.91, 0.91]) cube(bolts, [x, 0.291, disc[2]], [0.14, 0.04, 0.26], ['+v']);

  mesh(rear, mount, skins.back, 'engine-cowls');
  mesh(rear, lining, soot, 'engine-trays-and-liners');
  mesh(rear, ribs, steel, 'engine-slot-ribs');
  mesh(rear, tier, edge, 'aft-spine');
  mesh(rear, rings, steel, 'engine-throat-rings');
  mesh(rear, faceplate, servicePlate(), 'aft-service-plates');
  mesh(rear, perforated, servicePlate('perforated'), 'aft-perforated-columns');
  mesh(rear, bolts, steel, 'aft-pipes-and-crossbar');
  mesh(rear, red, aftRecess(), 'aft-red-recess');
  mesh(rear, yellow, lit('#E9B949'), 'aft-yellow-disc');
  const material = lit(ENGINE.cold);
  material.vertexColors = true;
  const flame = mesh(rear, hot, material, 'flame');
  flame.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return flame;
}

let recessPaint;
function aftRecess() {
  if (recessPaint) return recessPaint;
  recessPaint = std('#8C6157', { rough: 0.82, metal: 0.2, emissive: '#D12415', ei: 0.52 });
  recessPaint.map = canvasTex(128, 64, (pen, w, h) => {
    const spill = pen.createLinearGradient(0, 0, 0, h);
    spill.addColorStop(0, '#5D2018');
    spill.addColorStop(0.24, '#1C0F0D');
    spill.addColorStop(0.71, '#26120E');
    spill.addColorStop(1, '#7F2417');
    pen.fillStyle = spill;
    pen.fillRect(0, 0, w, h);
    for (let x = 8; x < w; x += 13) {
      pen.fillStyle = '#120D0B';
      pen.fillRect(x, 8, 5, h - 14);
      pen.fillStyle = '#643024';
      pen.fillRect(x + 5, 10, 1, h - 19);
    }
    pen.fillStyle = '#8D4E34';
    pen.fillRect(0, h - 9, w, 1);
  });
  recessPaint.emissiveMap = recessPaint.map;
  return recessPaint;
}

function plumes(g) {
  const haze = group(g, 'plumes');
  const z = zAt(ENGINES.slot.u);
  for (const x of [-1.63, -0.54, 0.54, 1.63]) glow(haze, ENGINE.bloom, 2.72, x, 0.085, z, 0.88);
  for (const s of [-1, 1]) {
    const x = s * ENGINES.nozzles.x;
    const nz = zAt(ENGINES.nozzles.u);
    glow(haze, '#FFD99A', 1.68, x, 0.14, nz, 0.48);
    glow(haze, ENGINE.bloom, 3.82, x, 0.085, nz, 0.72);
  }
  // Keep the bloom at its own throat and taper its opacity edge-on.
  const normal = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const at = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  for (const sprite of haze.children) {
    const opacity = sprite.material.opacity;
    sprite.userData.size = sprite.scale.x;
    sprite.userData.opacity = opacity;
    sprite.scale.set(0, 0, 1);
    sprite.onBeforeRender = (_renderer, _scene, camera) => {
      camera.getWorldPosition(eye);
      sprite.getWorldPosition(at);
      haze.getWorldQuaternion(rotation);
      normal.set(...BACK).applyQuaternion(rotation);
      const k = clamp((eye.sub(at).normalize().dot(normal) + 0.33) / 1.33);
      sprite.material.opacity = (sprite.userData.lit ?? opacity) * k ** 0.58;
    };
  }
  haze.visible = false;
  return haze;
}

// Short, hot exhaust immediately below the emitters during the level lift.
function lowLiftExhaust(g) {
  const exhaust = group(g, 'low-lift-exhaust');
  const slot = glow(exhaust, '#FFD298', 1, 0, -0.28, zAt(ENGINES.slot.u), 0.95);
  slot.scale.set(7.0, 1.42, 1);
  for (const side of [-1, 1]) {
    const nozzle = glow(exhaust, '#FFCC92', 1, side * ENGINES.nozzles.x, -0.31, zAt(ENGINES.nozzles.u), 0.94);
    nozzle.scale.set(2.58, 1.56, 1);
    const spill = glow(exhaust, '#FFBD83', 1, side * 1.65, -0.19, zAt(15.9), 0.63);
    spill.scale.set(2.9, 0.7, 1);
    spill.userData.nearDeck = true;
  }
  for (const sprite of exhaust.children) {
    sprite.userData.opacity = sprite.material.opacity;
    sprite.userData.extent = sprite.scale.clone();
    sprite.scale.set(0, 0, 1);
  }
  exhaust.visible = false;
  return exhaust;
}

let pool;
function wash(g) {
  pool ??= canvasTex(128, 128, (pen, w, h) => {
    const fade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, 'rgba(255,255,255,0.84)');
    fade.addColorStop(0.35, 'rgba(255,255,255,0.42)');
    fade.addColorStop(0.72, 'rgba(255,255,255,0.08)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const patch = ground(g);
  patch.name = 'wash';
  const z = (zAt(ENGINES.slot.u) + zAt(ENGINES.nozzles.u)) / 2;
  for (const [wide, deep, opacity, y, shift] of [[9.3, 8, 1.0, 0.053, 0], [16, 14, 0.67, 0.047, 0], [9.5, 14.4, 0.81, 0.044, -7.4]]) {
    const plane = bin();
    const mid = z + shift;
    quad(plane, [[-wide / 2, y, mid - deep / 2], [wide / 2, y, mid - deep / 2], [wide / 2, y, mid + deep / 2], [-wide / 2, y, mid + deep / 2]], Y);
    const material = new THREE.MeshBasicMaterial({ color: ENGINE.wash, map: pool, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    mesh(patch, plane, material, 'exhaust-wash');
  }
  for (const x of [-2.1, 0, 2.1]) {
    const haze = glow(patch, '#FFB475', 1, x, 0.37, z, 0.27);
    haze.scale.set(7.5, 0.72, 1);
  }
  for (const x of [-2.15, 2.15]) {
    const haze = glow(patch, '#FFC98D', 1, x, 0.36, -3.4, 0.31);
    haze.scale.set(4.4, 0.57, 1);
  }
  patch.visible = false;
  return patch;
}

///////////////
// Flank magazine
///////////////

function magazine(g, skins) {
  const { u, y, span: [wide, high], depth, drum } = CHARGE_BAY;
  const hullSide = fuselage(u).half;
  const taper = (fuselage(u - 0.05).half - fuselage(u + 0.05).half) / 0.1;
  const bay = group(g, 'charge-bay', [hullSide + 0.013, y, zAt(u)]);
  bay.rotation.y = Math.atan(taper);

  const frame = bin();
  const pocket = bin();
  const rails = bin();
  const casings = bin();
  const bands = bin();
  const indicator = bin();
  const lens = bin();
  const wh = wide / 2;
  const hh = high / 2;

  // Local +x points out of the opening, z runs along the flank and y up the jamb.
  for (const s of [-1, 1]) {
    cube(frame, [0.033, s * (hh + 0.024), 0], [0.125, 0.1, wide + 0.15]);
    cube(frame, [0.032, 0, s * (wh + 0.027)], [0.125, high + 0.1, 0.102]);
    cube(pocket, [-depth / 2, s * (hh - 0.017), 0], [depth, 0.05, wide]);
    cube(pocket, [-depth / 2, 0, s * (wh - 0.017)], [depth, high, 0.05]);
    for (const y of [-0.39, 0.39]) {
      shaft(rails, [-depth + 0.08, y, s * (wh - 0.035)], [-0.11, y, s * (wh - 0.035)], 0.026, 5);
      const z = s * (wh - drum.radius - 0.065);
      const p = [-drum.length - 0.21, y, z];
      const guide = y - drum.radius * 0.86;
      const along = [-depth + 0.12, -0.065];
      for (const dz of [-0.074, 0.074]) shaft(rails, [along[0], guide, z + dz], [along[1], guide, z + dz], 0.025, 4);
      for (const x of [-0.92, -0.22]) cube(rails, [x, guide, (z + s * wh) / 2], [0.092, 0.072, wh - Math.abs(z)], ['-v']);
      turn(casings, p, X, [[0, 0], [0, drum.radius * 0.83], [0.062, drum.radius], [drum.length, drum.radius * 0.93], [drum.length, 0]], 14);
      for (const x of [0.084, drum.length - 0.12]) {
        turn(bands, add(p, [x, 0, 0]), X, [[0, drum.radius * 1.035], [0.038, drum.radius * 1.035]], 12);
      }
      turn(rails, add(p, [drum.length, 0, 0]), X, [[0, drum.radius * 0.57], [0.027, drum.radius * 0.57], [0.027, 0]], 8);
      turn(bands, add(p, [-0.012, 0, 0]), [-1, 0, 0], [[0, drum.radius * 0.58], [0, 0]], 8);
      cube(indicator, [-0.21, y, s * 0.3], [0.13, 0.12, 0.075], ['+w']);
      cube(lens, [-0.142, y, s * 0.3], [0.015, 0.065, 0.029], ['-u']);
    }
    for (const y of [-0.11, 0.09]) {
      const tube = [[-depth + 0.055, y - 0.16, s * (wh - 0.075)], [-0.86, y - 0.16, s * (wh - 0.075)],
        [-0.69, y + 0.08, s * (wh - 0.075)], [-0.17, y + 0.08, s * (wh - 0.075)]];
      tube.slice(1).forEach((p, i) => shaft(rails, tube[i], p, 0.027, 5));
    }
    for (const x of [-0.86, -0.31]) {
      quad(lens, [[x, 0.108, s * (wh - 0.042)], [x + 0.094, 0.108, s * (wh - 0.042)],
        [x + 0.094, 0.136, s * (wh - 0.042)], [x, 0.136, s * (wh - 0.042)]], [0, 0, -s]);
    }
  }
  cube(pocket, [-depth, 0, 0], [0.05, high, wide]);
  cube(rails, [-depth + 0.034, 0, 0], [0.06, high - 0.18, 0.51], ['-u']);
  for (const z of [-0.33, 0, 0.33]) {
    cube(lens, [-0.81, hh - 0.064, z], [0.17, 0.022, 0.044], ['+v']);
  }
  const redSteel = std('#4D3A36', { rough: 0.68, metal: 0.27, emissive: '#D12F20', ei: 0.25 });
  mesh(bay, frame, skins.wing, 'charge-bay-frame');
  mesh(bay, pocket, magazineWalls(), 'charge-bay-walls');
  mesh(bay, rails, redSteel, 'charge-bay-rails');
  mesh(bay, casings, std('#47352F', { rough: 0.54, metal: 0.3, emissive: '#A51D13', ei: 0.20, flat: false }), 'charge-bay-drums');
  mesh(bay, bands, redSteel, 'charge-bay-bands');
  mesh(bay, indicator, servicePlate(), 'charge-bay-controls');
  mesh(bay, lens, lit('#DD3820'), 'charge-bay-lamps');

  const hinge = group(bay, 'charge-cover-hinge', [0.102, hh + 0.05, 0]);
  const door = bin();
  const ribs = bin();
  const hw = bin();
  const tall = high + 0.085;
  cube(door, [0, -tall / 2, 0], [0.066, tall, wide + 0.08]);
  for (const s of [-1, 1]) {
    cube(ribs, [-0.047, -tall / 2, s * (wh - 0.12)], [0.041, tall - 0.16, 0.09], ['+u']);
    shaft(hw, [-0.014, 0, s * 0.55], [-0.014, 0, s * 0.72], 0.074, 8);
  }
  cube(hw, [0.046, 0.19 - tall, 0], [0.04, 0.18, 0.21], ['-u']);
  cube(hw, [-0.047, 0.18 - tall, 0], [0.042, 0.19, 0.32], ['+u']);
  mesh(hinge, door, skins.cover, 'charge-bay-cover');
  mesh(hinge, ribs, edge, 'charge-cover-stiffeners');
  mesh(hinge, hw, steel, 'charge-cover-hardware');
  const bearing = bin();
  turn(bearing, [-0.04, hh + 0.35, -1.06], X,
    [[0, 0.35], [0.11, 0.34], [0.16, 0.29], [0.23, 0.28], [0.23, 0.12], [0.17, 0.11], [0.17, 0]], 12);
  mesh(bay, bearing, gunmetal, 'charge-cover-bearing');

  // The loose charge appears only when explicitly staged for the inside-out view (38).
  const sample = group(bay, 'charge-bay-staged-drum', [0.88, 0, 0.03]);
  const body = bin();
  const strips = bin();
  const base = [0, 0.32, -0.31];
  const axis = unit([0.31, -0.65, 0.62]);
  turn(body, base, axis, [[0, 0], [0, 0.13], [0.29, 0.13], [0.33, 0.17], [0.61, 0.17], [0.67, 0.13], [0.94, 0.13], [0.94, 0]], 6);
  for (const l of [0.06, 0.18, 0.72, 0.84]) {
    turn(strips, base, axis, [[l, 0.137], [l + 0.044, 0.137]], 6);
  }
  mesh(sample, body, steel, 'charge-staged-casing');
  mesh(sample, strips, cabinLens, 'charge-staged-lenses');
  sample.visible = false;

  const poseChargeBay = (p, staged = false) => {
    const k = clamp(p);
    hinge.rotation.z = k * 1.87;
    sample.visible = staged && k > 0.9;
  };
  return { chargeCover: hinge, poseChargeBay };
}

let bayWalls;
function magazineWalls() {
  if (bayWalls) return bayWalls;
  bayWalls = std('#FFFFFF', { rough: 0.8, metal: 0.15, emissive: '#7D1A10', ei: 0.29 });
  bayWalls.map = canvasTex(192, 192, (pen, w, h) => {
    pen.fillStyle = '#422B2A';
    pen.fillRect(0, 0, w, h);
    for (const y of [11, 58, 127, 174]) {
      pen.fillStyle = '#271816';
      pen.fillRect(0, y, w, 8);
      pen.fillStyle = '#65423B';
      pen.fillRect(0, y + 1, w, 2);
      for (let x = 11; x < w; x += 31) pen.fillRect(x, y + 4, 3, 3);
    }
    for (const x of [12, 67, 122, 177]) {
      pen.fillStyle = '#2D1D1B';
      pen.fillRect(x, 15, 5, h - 30);
    }
  });
  bayWalls.emissiveMap = bayWalls.map;
  return bayWalls;
}

export function build(g, _m, skin = {}) {
  const skins = skin.skins ?? hullSkins(skin.livery ?? g.userData.livery);
  const flightSurfaces = group(g, 'wings-and-tip-mounts');
  wingSockets(flightSurfaces, skins);
  const wingPaint = skins.wing.clone();
  wingPaint.emissive.set('#A9ACA3');
  wingPaint.emissiveMap = wingPaint.map;
  wingPaint.emissiveIntensity = 0.32;
  g.userData.wings = [-1, 1].map((s) => blade(flightSurfaces, s, wingPaint));
  tipMounts(flightSurfaces);
  for (let i = 0; i < LEGS.length; i += 1) {
    for (const s of [-1, 1]) landingLeg(g, LEGS[i], s, i);
  }
  const boarding = group(g, 'boarding-assembly');
  return {
    ramp: ramp(boarding, skins),
    door: doorway(boarding, skins),
    flame: engines(g, skins),
    plumes: plumes(g),
    lowLiftExhaust: lowLiftExhaust(g),
    wash: wash(g),
    ...magazine(g, skins),
  };
}
