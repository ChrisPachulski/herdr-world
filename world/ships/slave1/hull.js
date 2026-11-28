// Slave I at rest lies on its engine plate, with the broad crown toward +z.
// The skirt, shoulder fairings and fuselage share the stations in plan.js.
import { THREE, canvasTex, cyl, sign, std } from '../../../storyboard/rig.js';
import { ARCH, BASE, BODY_END, CANOPY, CHARGE_BAY, DOOR, ENGINES, FUSE_START, GUNS, LAYOUT, LONG, RAMP, RIM_TOP, TIP_FACE, WING, body, fuselage, standing, zAt } from './plan.js';
import { LAMP, LIVERIES, bar, barReadout, bin, block, cube, hash, hullSkins, lit, mesh, quad, redGauge, surfaces, unit } from './kit.js';
import { STATION_PIVOT, stationPitch } from './cockpit.js';

export { doors } from './boarding.js';
export function rampBody() {}

const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const AFT = [0, 0, -1];
const TAU = Math.PI * 2;
const SIDES = [-1, 1];
const sequence = (n, make) => Array.from({ length: n + 1 }, (_, i) => make(i / n, i));
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const ordered = (points) => [...new Set(points.map((x) => Math.round(x * 1e7) / 1e7))].sort((a, b) => a - b);

function area(g, name) {
  const group = new THREE.Group();
  group.name = name;
  g.add(group);
  return group;
}

// An indexed patch with shared vertices along its curves. Degenerate end triangles
// at a cap or where an aperture closes are omitted.
function patch(g, name, material, rows, facing, { uv, normal, shade, cut, shadow = true } = {}) {
  const position = [];
  const tex = [];
  const normals = [];
  const colors = [];
  const index = [];
  const tile = material.userData.metres || 4;
  const across = rows[0].length;
  rows.forEach((row, i) => row.forEach((p, j) => {
    position.push(...p);
    tex.push(...(uv?.(p, i, j) ?? [p[0] / tile, -p[2] / tile]));
    if (normal) normals.push(...normal(p, i, j));
    if (shade) colors.push(...shade(p, i, j));
  }));

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const out = new THREE.Vector3(...facing);
  function triangle(i, j, k) {
    a.fromArray(position, i * 3);
    b.fromArray(position, j * 3).sub(a);
    c.fromArray(position, k * 3).sub(a);
    b.cross(c);
    if (b.lengthSq() < 1e-13) return;
    if (b.dot(out) >= 0) index.push(i, j, k);
    else index.push(i, k, j);
  }
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < across - 1; j += 1) {
      if (cut?.(i, j)) continue;
      const n = i * across + j;
      triangle(n, n + across, n + across + 1);
      triangle(n, n + across + 1, n + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  geometry.setIndex(index);
  if (normal) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else geometry.computeVertexNormals();
  if (shade) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const shell = new THREE.Mesh(geometry, material);
  shell.name = name;
  shell.castShadow = shadow;
  shell.receiveShadow = shadow;
  g.add(shell);
  return shell;
}

const tinted = (material) => {
  const clone = material.clone();
  clone.vertexColors = true;
  return clone;
};

// Skirt and fuselage

const ARCH_U = (ARCH.u[0] + ARCH.u[1]) / 2;
const ARCH_LONG = (ARCH.u[1] - ARCH.u[0]) / 2;
const ARCH_Y = WING.pivot[1];
const ARCH_RAD = Math.min(WING.ring, ARCH.high - ARCH_Y);
const SOCKET_STATIONS = sequence(16, (t) => ARCH_U + ARCH_LONG * Math.cos(Math.PI * t));
const LOBE_END = BODY_END;
const CHANNEL_START = DOOR.u - 2.5;
const CHANNEL_BOTTOM = DOOR.sill - 0.3;
const FLOOR_END = DOOR.u + (CHANNEL_BOTTOM - BASE) / Math.tan(RAMP.down);
const SKIRT_STATIONS = ordered([
  0, 0.08, 0.24, 0.48, 0.8, 1.2, 1.65, 2.15, 2.7, 3.3, 3.65,
  ...SOCKET_STATIONS.filter((_, i) => i % 2 === 0),
  8.6, 9.15, 9.7, CHANNEL_START, 10.8, 11.5, 12, DOOR.u,
  13.25, 14, 14.75, 15.5, 16.25, FLOOR_END, 17.25, 17.8, 18.3, 18.64, 18.88, LOBE_END,
]);
const channelFloor = (u) => Math.max(BASE, CHANNEL_BOTTOM - (u - DOOR.u) * Math.tan(RAMP.down));

function skirtHalf(u) {
  if (u >= 17.8) {
    const t = (u - 17.8) / (LOBE_END - 17.8);
    return RAMP.channel + 1.04 * Math.sqrt(Math.max(0, 1 - t * t));
  }
  // The skirt rolls in beneath the socket, leaving the lower linkage visible.
  const opening = ease(3.25, 4.9, u) * (1 - ease(7.1, 8.8, u));
  const lobe = ease(10.6, 13.0, u) * (1 - ease(16.2, 17.8, u));
  const belly = 0.49 * ease(0.25, 2.5, u) * (1 - ease(11.0, 17.8, u));
  return body(u).half + belly - 0.1 * opening + 0.46 * lobe + 0.15 * ease(15, 17.8, u);
}

function skirtTop(u, x) {
  const half = skirtHalf(u);
  const k = clamp(x / Math.max(half, 0.001), 0, 1);
  const dome = Math.max(0, 1 - k * k) ** 0.61;
  const crown = 0.39 * ease(0, 0.9, u) * (1 - ease(2.2, 4.7, u));
  const well = 0.74 * ease(2.8, 4.0, u) * (1 - ease(8.0, 9.8, u)) * (1 - ease(1.23, 2.2, x));
  const socketBed = 0.75 * ease(3.6, 5.1, u) * (1 - ease(7.1, 8.8, u)) * ease(2.45, 4.75, x);
  const { top } = body(u);
  const shoulder = RIM_TOP + Math.max(0, (top + crown - RIM_TOP) * dome * (1 - 0.39 * k * ease(1.3, 4.3, u)) - well - socketBed);
  if (u <= CHANNEL_START) return shoulder;
  const side = clamp((x - RAMP.channel) / Math.max(half - RAMP.channel, 0.001), 0, 1);
  const arch = 0.62 * (1 - side) + 0.69 * Math.sin(Math.PI * side) ** 0.58;
  const lobe = mix(RIM_TOP, 4.12, 1 - ease(12.3, LOBE_END, u));
  return mix(shoulder, RIM_TOP + (lobe - RIM_TOP) * arch, ease(CHANNEL_START, DOOR.u + 0.86, u));
}

const rimTop = (u) => RIM_TOP + 0.12 + 0.12 * ease(9.4, 13, u);
const plateHalf = (u) => Math.max(u >= FLOOR_END ? RAMP.channel : 0, skirtHalf(u) - 0.25);
const rimMaterials = new Map();

// Narrow ribs around the skirt edge. The relief comes from the rolled lip
// and the shadow painted inside each groove in the metre-scaled strip.
function rimPaint(livery) {
  if (rimMaterials.has(livery)) return rimMaterials.get(livery);
  const { rim, body: coat } = LIVERIES[livery];
  const material = std('#FFFFFF', { rough: 0.88, metal: 0.15, flat: false });
  const map = canvasTex(512, 128, (pen, w, h) => {
    pen.fillStyle = rim;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = coat;
    pen.fillRect(0, 0, w, 19);
    pen.fillStyle = '#242521';
    pen.fillRect(0, 25, w, 86);
    for (let i = 0; i < 38; i += 1) {
      const x = (i * w) / 38;
      pen.fillStyle = i % 6 ? '#423E37' : '#605547';
      pen.fillRect(x, 27 + i % 3, 9, 80);
      pen.fillStyle = '#6B6154';
      pen.fillRect(x, 30, 2, 73);
      pen.fillStyle = '#191916';
      pen.fillRect(x + 9, 28, 3, 77);
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  material.map = map;
  rimMaterials.set(livery, material);
  return material;
}

function skirt(g, skins, livery) {
  const dome = tinted(skins.body);
  const back = tinted(skins.back);
  const rim = rimPaint(livery);
  for (const s of SIDES) {
    // Port and starboard use the same paint projection through the crown.
    const cover = (u, channel) => {
      const inside = channel ? RAMP.channel : RAMP.channel * ease(9.15, CHANNEL_START, u);
      const half = skirtHalf(u);
      return sequence(5, (t) => {
        const x = mix(inside, half, Math.sin(t * Math.PI / 2));
        return [s * x, mix(skirtTop(u, x), rimTop(u), t ** 16), zAt(u)];
      });
    };
    const fore = SKIRT_STATIONS.filter((u) => u <= CHANNEL_START);
    const channel = SKIRT_STATIONS.filter((u) => u >= CHANNEL_START);
    const slope = ([x]) => {
      const a = Math.abs(x) / 5.2;
      return [1 - a * 0.12, 1 - a * 0.13, 1 - a * 0.14];
    };
    if (s > 0) patch(g, 'skirt-crown', dome, fore.map((u) => {
      const half = cover(u, false);
      return [...half.slice().reverse().map(([x, y, z]) => [-x, y, z]), ...half];
    }), UP, { shade: slope });
    patch(g, 'skirt-ramp-lobe', dome, channel.map((u) => cover(u, true)), UP, { shade: slope });

    let along = 0;
    const rimRows = SKIRT_STATIONS.map((u, i) => {
      if (i > 0) along += Math.hypot(skirtHalf(u) - skirtHalf(SKIRT_STATIONS[i - 1]), u - SKIRT_STATIONS[i - 1]);
      return along;
    });
    const lip = SKIRT_STATIONS.map((u) => {
      const x = skirtHalf(u);
      return [[plateHalf(u), BASE], [x * 0.985, BASE - 0.27], [x, BASE - 0.15], [x, rimTop(u)]]
        .map(([x, y]) => [s * x, y, zAt(u)]);
    });
    patch(g, 'skirt-vent-band', rim, lip, [s, -0.4, 0], { uv: (p, i, j) => [rimRows[i] / 4.9, [0, 0.1, 0.22, 1][j]] });

    const shadow = ([x, , z]) => {
      const u = zAt(0) - z;
      const { slot, nozzles } = ENGINES;
      const above = Math.hypot(Math.max(0, Math.abs(x) - slot.half), u - slot.u);
      const below = Math.hypot(Math.abs(x) - nozzles.x, u - nozzles.u) - nozzles.r * 0.75;
      const d = Math.max(0, Math.min(above, below));
      const k = 0.86 - 0.47 * Math.exp(-(d ** 2) / 1.4);
      return [k, k * 0.95, k * 0.9];
    };
    const plate = (stations, open) => stations.map((u) => sequence(1, (t) => [
      s * mix(open ? RAMP.channel : 0, plateHalf(u), t), BASE, zAt(u),
    ]));
    patch(g, 'skirt-engine-plate', back, plate(SKIRT_STATIONS.filter((u) => u <= FLOOR_END), false), DOWN, { shade: shadow });
    patch(g, 'skirt-engine-plate', back, plate(SKIRT_STATIONS.filter((u) => u >= FLOOR_END), true), DOWN, { shade: shadow });

    const wall = channel.filter((u) => u >= DOOR.u).map((u) => [
      [s * RAMP.channel, channelFloor(u), zAt(u)],
      [s * RAMP.channel, skirtTop(u, RAMP.channel), zAt(u)],
    ]);
    patch(g, 'skirt-ramp-channel', skins.body, wall, [-s, 0, 0], { uv: ([, y, z]) => [-z / 8, y / 8] });
  }

  const floor = SKIRT_STATIONS.filter((u) => u >= DOOR.u && u <= FLOOR_END);
  patch(g, 'skirt-channel-bed', skins.back, floor.map((u) => SIDES.map((s) => [s * RAMP.channel, channelFloor(u), zAt(u)])), UP);
}

const CANOPY_MID = (CANOPY.u[0] + CANOPY.u[1]) / 2 + 0.25;
const CANOPY_LONG = (CANOPY.u[1] - CANOPY.u[0]) / 2 + 0.55;
const CANOPY_STEPS = 32;
const GLASS_HALF = CANOPY.half + 0.025;
const GLASS_RISE = CANOPY.bulge * 0.67;
const BAY_LOW = CHARGE_BAY.y - CHARGE_BAY.span[1] / 2;
const BAY_HIGH = CHARGE_BAY.y + CHARGE_BAY.span[1] / 2;
const BAY_U = [CHARGE_BAY.u - CHARGE_BAY.span[0] / 2, CHARGE_BAY.u + CHARGE_BAY.span[0] / 2];
const ROOT = 1.38;
const TIP_START = TIP_FACE.u[0];
const shoulder = (u) => ease(ROOT, 5.1, u) * (1 - ease(6.8, 12.5, u));
const canopySpan = (t) => Math.max(0, 1 - t * t) ** 0.42 * (1 - 0.11 * t);

function frameX(u, width, length) {
  return width * canopySpan((u - CANOPY_MID) / length);
}

function section(u) {
  const f = fuselage(Math.max(FUSE_START, u));
  const root = ease(ROOT, FUSE_START + 0.6, u);
  const socket = shoulder(u);
  const tip = ease(LONG - 0.68, LONG, u);
  const mountDistance = (u - (zAt(0) - GUNS.mount[2])) / 0.62;
  const lug = 0.13 * Math.exp(-(mountDistance ** 2));
  const taper = 0.23 * ease(8.2, 20.2, u) * (1 - ease(13.8, 15.45, u) * (1 - ease(17.36, 19.0, u)));
  const half = mix(0, f.half + 1.25 * socket + lug - taper, root) * (1 - tip * 0.49);
  const top = mix(body(ROOT).top, f.top, root) - 0.12 * socket - 0.15 * tip;
  const under = u >= TIP_START ? Math.min(f.under, top - 0.035) : f.under;
  const edge = Math.max(top - (0.68 + 0.53 * socket - 0.59 * tip), (under ?? 0) + 0.02);
  return { half, top, edge, base: under ?? (u < 9.0 ? BASE + 0.12 : 2.1), socket };
}

function roofY(x, u) {
  const { top, half, edge } = section(u);
  const k = clamp(Math.abs(x) / Math.max(0.001, half), 0, 1);
  return mix(edge, top, Math.max(0, 1 - k ** 2.65) ** 0.65);
}

function roofNormal([x, , z]) {
  const u = zAt(0) - z;
  const d = 0.008;
  const a = clamp(u - d, ROOT, LONG);
  const b = clamp(u + d, ROOT, LONG);
  return unit([-(roofY(x + d, u) - roofY(x - d, u)) / (2 * d), 1, (roofY(x, b) - roofY(x, a)) / (b - a)]);
}

function flankPoint(u, y, side) {
  const { edge, base, half, socket } = section(u);
  const { pivot } = WING;
  const t = clamp((edge - y) / Math.max(0.04, edge - base), 0, 1);
  const reach = ease(3.05, 5.4, u) * (1 - ease(6.8, 10.1, u));
  const fair = Math.max(0, pivot[0] + 0.42 - half) * reach * Math.sin(Math.PI * t * 0.86) ** 0.68;
  const bevel = (1 - socket) * 0.15 * ease(0.7, 1, t);
  return [side * Math.max(0, half + fair - bevel), y, zAt(u)];
}

const COAMING_LONG = CANOPY_LONG + CANOPY.band + 0.14;
const COAMING_HALF = GLASS_HALF + CANOPY.band + 0.10;
const CANOPY_STATIONS = sequence(CANOPY_STEPS / 2, (t) => CANOPY_MID + COAMING_LONG * Math.cos(Math.PI * t));
const FUSE_STATIONS = ordered([
  ROOT, 2.15, 2.45, FUSE_START, ...CANOPY_STATIONS, ...SOCKET_STATIONS,
  9.9, 10.5, 11.2, 11.9, DOOR.u, 13.25, 14, 14.75, BAY_U[0],
  16, CHARGE_BAY.u, 16.9, BAY_U[1], 18.0, 18.8, 19.4, 19.85,
  TIP_START, 20.55, 20.82, 21.02, 21.18, 21.32, 21.43, LONG,
]);

function socketLimits(u) {
  const depth = ARCH_RAD * Math.sqrt(Math.max(0, 1 - ((u - ARCH_U) / ARCH_LONG) ** 2));
  return [ARCH_Y - depth, ARCH_Y + depth];
}

function flankRows(u, side) {
  const { base, edge } = section(u);
  const limits = socketLimits(u);
  const port = side > 0 ? ease(14.6, BAY_U[0], u) * (1 - ease(BAY_U[1], 18.2, u)) : 0;
  const low = clamp(mix(limits[0], BAY_LOW, port), base, edge);
  const high = clamp(mix(limits[1], BAY_HIGH, port), low, edge);
  return [base, low, high, edge].map((y) => flankPoint(u, y, side));
}

function fuselageSkin(g, skins) {
  const tile = skins.fuselage.userData.metres;
  for (const s of SIDES) {
    const roof = FUSE_STATIONS.map((u) => {
      const inner = frameX(u, COAMING_HALF - 0.036, COAMING_LONG);
      return sequence(3, (t) => {
        const x = s * mix(inner, section(u).half, Math.sin(t * Math.PI / 2));
        return [x, roofY(x, u), zAt(u)];
      });
    });
    patch(g, 'fuselage-roof', skins.fuselage, roof, UP, { normal: roofNormal });
    patch(g, 'fuselage-shoulder', skins.fuselage, FUSE_STATIONS.map((u) => flankRows(u, s)), [s, 0, 0], {
      uv: ([x, y, z]) => [(-z + s * 0.6) / (tile * 0.86), (1.39 * y - 0.27 * Math.abs(x)) / tile],
      cut: (i, j) => {
        if (j !== 1) return false;
        const u = (FUSE_STATIONS[i] + FUSE_STATIONS[i + 1]) / 2;
        return (u > ARCH.u[0] && u < ARCH.u[1]) || (s > 0 && u > BAY_U[0] && u < BAY_U[1]);
      },
    });
    const bottom = (u) => {
      const { base } = section(u);
      return [[0, base, zAt(u)], flankPoint(u, base, s)];
    };
    const overhang = FUSE_STATIONS.filter((u) => u >= DOOR.u && u <= TIP_START);
    const endFace = FUSE_STATIONS.filter((u) => u >= TIP_START);
    patch(g, 'fuselage-undercut', skins.back, overhang.map(bottom), DOWN);
    patch(g, 'fuselage-tip-armour', skins.housing, endFace.map(bottom), DOWN, { uv: ([x, y]) => [x / 4, y / 4] });
  }

  // The shoulder returns inside the raised wing flange, leaving the piston and clevis clear.
  const trim = tinted(skins.housing);
  for (const s of SIDES) {
    const arch = sequence(18, (t) => {
      const a = TAU * t;
      const u = ARCH_U + ARCH_LONG * Math.cos(a);
      const y = ARCH_Y + ARCH_RAD * Math.sin(a);
      const edge = flankPoint(u, y, s);
      return [edge, [s * (WING.pivot[0] - 0.12), y, zAt(u)]];
    });
    patch(g, 'wing-arch-return', trim, arch, [s, 0, 0], {
      uv: ([x, y, z]) => [(-z + 0.14 * x) / 4, y / 4],
      shade: (p, i, j) => j ? [0.44, 0.45, 0.43] : [0.85, 0.86, 0.8],
    });
  }

  const lip = bin();
  const bevel = bin();
  const edges = [[BAY_U[0], BAY_LOW], [BAY_U[1], BAY_LOW], [BAY_U[1], BAY_HIGH], [BAY_U[0], BAY_HIGH]];
  edges.forEach(([u, y], i) => {
    const [v, h] = edges[(i + 1) % edges.length];
    const a = flankPoint(u, y, 1);
    const b = flankPoint(v, h, 1);
    const inset = ([x, ...rest]) => [x - 0.14, ...rest];
    quad(bevel, [a, b, inset(b), inset(a)], [0, CHARGE_BAY.y - (y + h) / 2, (u + v) / 2 - CHARGE_BAY.u]);
    bar(lip, a, b, 0.031, 4);
  });
  mesh(g, bevel, skins.dark, 'charge-bay-rebate');
  mesh(g, lip, skins.housing, 'charge-bay-edge');
}

// Canopy and sill

function canopyLoop(t, half, long, over) {
  const a = t * TAU;
  const c = Math.cos(a);
  const u = CANOPY_MID + long * c;
  const x = Math.sign(Math.sin(a)) * half * canopySpan(c);
  return [x, roofY(x, u) + over, zAt(u)];
}

function paneMaterial(skins) {
  const glass = skins.glass.clone();
  glass.color.set('#252D38');
  glass.roughness = 0.24;
  glass.metalness = 0.34;
  glass.emissive.set('#353C50');
  glass.emissiveIntensity = 0.10;
  glass.transparent = true;
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eyed = normalize(vViewPosition);
      float grazing = pow(1.0 - clamp(dot(normal, eyed), 0.0, 1.0), 3.0);
      vec3 reflected = inverseTransformDirection(reflect(-eyed, normal), viewMatrix);
      float rail = exp(-abs(dot(reflected, vec3(0.19, 0.93, 0.31)) - 0.51) * 24.0);
      float roof = exp(-abs(reflected.y - 0.71) * 6.0);
      outgoingLight += vec3(0.16, 0.23, 0.34) * (rail * 0.82 + roof * 0.46 + grazing * 0.58);
      diffuseColor.a = mix(diffuseColor.a, 0.92, max(grazing * 0.63, rail * 0.43));
      #include <opaque_fragment>
    `);
  };
  return glass;
}

function buildCanopy(g, skins) {
  const ring = (make) => sequence(CANOPY_STEPS, make);
  const glass = paneMaterial(skins);
  const rim = (grow, lift) => ring((a) => canopyLoop(a, GLASS_HALF + grow, CANOPY_LONG + grow, lift));
  const glassRadii = [0, 0.45, 0.73, 0.92, 1];
  const glassAt = (r, a) => {
    const [x, , z] = canopyLoop(a, GLASS_HALF, CANOPY_LONG, 0);
    const u = mix(CANOPY_MID, zAt(0) - z, r);
    const y = roofY(x * r, u) + 0.095 + GLASS_RISE * Math.sqrt(1 - r * r);
    return [x * r, y, zAt(u)];
  };
  const glassRows = glassRadii.map((r) => ring((a) => glassAt(r, a)));
  const pane = patch(g, 'slave1-canopy', glass, glassRows, UP, {
    shadow: false,
    normal: (p, i, j) => {
      if (!i) return roofNormal(p);
      const r = glassRadii[i];
      const a = j / CANOPY_STEPS;
      const around = new THREE.Vector3(...glassAt(r, a + 0.001)).sub(new THREE.Vector3(...glassAt(r, a - 0.001)));
      const radial = new THREE.Vector3(...glassAt(Math.min(1, r + 0.005), a)).sub(new THREE.Vector3(...glassAt(r - 0.005, a)));
      return around.cross(radial).normalize().toArray();
    },
  });
  pane.userData.outside = 'window';
  const eye = new THREE.Vector3();
  const centre = new THREE.Vector3();
  pane.onBeforeRender = (renderer, scene, camera) => {
    camera.getWorldPosition(eye);
    centre.copy(pane.geometry.boundingSphere.center).applyMatrix4(pane.matrixWorld);
    glass.opacity = mix(0.52, 0.9, ease(5.6, 15, eye.distanceTo(centre)));
  };

  const outer = ring((a) => canopyLoop(a, COAMING_HALF, COAMING_LONG, 0));
  const sill = rim(0.18, 0.23).map(([x, y, z], i) => [x, y + 0.08 * Math.max(0, Math.cos(i * TAU / CANOPY_STEPS)), z]);
  patch(g, 'canopy-coaming', skins.band, [rim(0.04, 0.128), sill, outer], UP);
  patch(g, 'canopy-ochre-edge', skins.tip, [rim(0.012, 0.104), rim(0.066, 0.159)], UP);
  const seal = tinted(skins.grille);
  const well = rim(0.012, 0.105);
  const bottom = well.map(([x, , z]) => [x * 0.9, 5.15, mix(zAt(CANOPY_MID), z, 0.95)]);
  const liner = ring((t, i) => [
    [0, 5.13, zAt(CANOPY_MID)], bottom[i],
    [mix(bottom[i][0], well[i][0], 0.35), mix(5.15, well[i][1], 0.45), mix(bottom[i][2], well[i][2], 0.35)], well[i],
  ]);
  patch(g, 'canopy-well', seal, liner, UP, { shade: (p, i, j) => [0.35 + j * 0.18, 0.39 + j * 0.17, 0.43 + j * 0.16] });

  // Coaming and two short louvre banks at the lower corners (16).
  const vents = bin();
  const ribs = bin();
  for (const s of SIDES) {
    const points = sequence(9, (t) => canopyLoop(s * mix(0.032, 0.105, t), GLASS_HALF + 0.19, CANOPY_LONG + 0.2, 0.32));
    points.slice(1).forEach((p, j) => {
      const prev = points[j];
      const along = unit(p.map((k, d) => k - prev[d]));
      const out = unit([-along[2], 0, along[0]]);
      const c = p.map((k, d) => (k + prev[d]) / 2);
      block(vents, c, [along, UP, out], [0.11, 0.012, 0.093], ['-v', '+u', '-u']);
      block(ribs, [c[0], c[1] + 0.013, c[2]], [along, UP, out], [0.012, 0.009, 0.081], ['-v', '+w', '-w', '+u', '-u']);
    });
  }
  mesh(g, vents, skins.dark, 'canopy-sill-vents');
  mesh(g, ribs, skins.grille, 'canopy-sill-vent-blades');
  return cockpitBehindGlass(g);
}

function cockpitBehindGlass(g) {
  const carrier = area(g, 'slave1-canopy-cockpit');
  const pivot = area(carrier, 'canopy-station-pivot');
  pivot.position.set(...STATION_PIVOT);
  const cabin = area(pivot, 'canopy-station');
  cabin.position.copy(pivot.position).negate();
  const inside = surfaces();
  const padding = std('#4C4744', { rough: 0.88, metal: 0.02, flat: false });
  const webbing = std('#766E5D', { rough: 0.92 });
  const panel = bin();
  const seats = bin();
  const tubing = bin();
  const straps = bin();
  const sleeves = bin();
  for (const [x, y, z] of [LAYOUT.pilot, LAYOUT.second]) {
    const width = 0.53;
    cube(seats, [x, y + 0.51, z + 0.01], [width, 0.15, 0.46], ['-v']);
    cube(seats, [x, y + 0.96, z - 0.25], [width, 0.78, 0.12], ['-w']);
    cube(panel, [x, y + 0.38, z - 0.04], [width + 0.075, 0.11, 0.51], ['-v']);
    cube(panel, [x, y + 0.84, z - 0.168], [0.118, 0.089, 0.039], ['-w']);
    for (const s of SIDES) {
      const at = x + s * 0.29;
      bar(tubing, [at, y + 0.44, z - 0.23], [at, y + 1.49, z - 0.31], 0.032, 5);
      bar(sleeves, [at, y + 0.8, z - 0.258], [at, y + 1.15, z - 0.285], 0.048, 6);
      const p = [[x + s * 0.19, y + 1.31, z - 0.175], [x + s * 0.026, y + 0.83, z - 0.174], [x + s * 0.21, y + 0.65, z - 0.173]];
      for (let i = 0; i < 2; i += 1) {
        const [a, b] = [p[i], p[i + 1]];
        quad(straps, [a, b, [b[0] + 0.053, b[1], b[2]], [a[0] + 0.053, a[1], a[2]]], [0, 0, 1]);
      }
    }
    const disc = cyl(cabin, 0.245, 0.272, 0.105, padding, x, y + 1.5, z - 0.28, 12, false);
    disc.rotation.x = Math.PI / 2;
    cube(panel, [x, y + 0.47, z + 0.42], [0.22, 0.11, 0.14], ['-v']);
    for (const s of SIDES) bar(tubing, [x, y + 0.49, z + 0.42], [x + s * 0.145, y + 0.64, z + 0.42], 0.032, 5);
  }
  mesh(cabin, seats, padding, 'canopy-seat-pads');
  mesh(cabin, tubing, inside.steel, 'canopy-seat-tubes');
  mesh(cabin, sleeves, inside.sleeve, 'canopy-seat-sleeves');
  mesh(cabin, straps, webbing, 'canopy-seat-harnesses');

  const { x, z, y: [lo, hi] } = LAYOUT.display;
  cube(panel, [x + 0.03, (lo + hi) / 2, z], [0.12, hi - lo, 0.46]);
  mesh(cabin, panel, inside.bezel, 'canopy-instrument-cases');
  sign(cabin, 0.35, hi - lo - 0.12, (pen, w, h) => {
    pen.fillStyle = '#3A0710';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#DD3A28';
    pen.lineWidth = 2;
    pen.strokeRect(4, 4, w - 8, h - 8);
    redGauge(pen, w / 2, h * 0.46, w * 0.32, 'target');
    for (const v of [0.1, 0.16, 0.68, 0.76, 0.88]) barReadout(pen, w * 0.12, h * v, w * 0.76, h * 0.025, 0.65, 9);
  }, { x: x + 0.093, y: (lo + hi) / 2, z, ry: Math.PI / 2, ppm: 180 });
  const lamps = bin();
  const brace = bin();
  for (const s of SIDES) {
    const a = [s * 0.82, LAYOUT.pod.roof - 0.2, 4.84];
    const b = [s * 0.68, LAYOUT.pod.roof - 0.2, 5.42];
    bar(brace, a, b, 0.046, 4);
    const face = ([x, y, z]) => [x, y - 0.043, z];
    bar(lamps, face(a), face(b), 0.025, 4);
    bar(brace, [s * 0.81, 5.05, 5.8], [s * 1.04, 6.22, 5.12], 0.042, 5);
  }
  mesh(carrier, brace, inside.steel, 'canopy-inner-braces');
  mesh(carrier, lamps, lit('#D8D6CB'), 'canopy-inner-lamps');
  const poseCanopy = (k, pose = standing(k)) => {
    carrier.quaternion.copy(pose.quaternion).invert();
    carrier.position.copy(pose.position).applyQuaternion(carrier.quaternion).negate();
    pivot.rotation.x = stationPitch(k);
  };
  poseCanopy(0);
  return poseCanopy;
}

// Hood and tip

function doorway(g, skins) {
  const z = DOOR.z;
  const top = DOOR.sill + DOOR.high;
  const { half } = DOOR;
  const inner = [[-half, DOOR.sill], [-half, top], [half, top], [half, DOOR.sill]];
  const face = new THREE.Shape();
  const outer = [[-2.34, DOOR.sill - 0.52], [-2.05, 3.27], [-1.61, 4.02],
    [-1.16, 4.52], [-0.74, 4.71], [0.74, 4.71], [1.16, 4.52], [1.61, 4.02],
    [2.05, 3.27], [2.34, DOOR.sill - 0.52], ...inner.slice().reverse()];
  outer.forEach(([x, y], i) => (i ? face.lineTo(x, y) : face.moveTo(x, y)));
  const geometry = new THREE.ShapeGeometry(face);
  geometry.rotateY(Math.PI);
  geometry.translate(0, 0, z + 0.018);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  const bulkhead = new THREE.Mesh(geometry, skins.housing);
  bulkhead.name = 'ramp-hood-bulkhead';
  g.add(bulkhead);

  const liners = bin();
  const casting = bin();
  for (const s of SIDES) {
    const trace = [[s * 1.48, 2.35, z - 1.09], [s * 1.23, 3.13, z - 0.48], [s * 1.3, 3.91, z - 0.23],
      [s * 1.46, 4.32, z - 0.64], [s * 1.51, 4.58, zAt(15.8)], [s * 1.02, 5.11, zAt(19.65)], [s * 0.85, 5.83, zAt(20.6)]];
    const outside = trace.map(([x, y, z], i) => [x + s * (i < 4 ? 0.43 : 0.11), y + 0.14, z + (i < 4 ? 0.21 : 0)]);
    const inset = trace.map(([x, y, z], i) => [x - s * (i < 4 ? 0.11 : 0.07), y + 0.095, z + 0.055]);
    for (let i = 1; i < trace.length; i += 1) {
      quad(casting, [trace[i - 1], trace[i], outside[i], outside[i - 1]], [s, -0.58, -0.32]);
      quad(liners, [trace[i - 1], trace[i], inset[i], inset[i - 1]], [-s, -0.35, -0.23]);
    }
  }
  mesh(g, casting, skins.housing, 'ramp-hood-shoulders');
  mesh(g, liners, skins.wing, 'ramp-hood-insets');
}

function tip(g, skins) {
  const metal = bin();
  const recess = bin();
  const pipes = bin();
  const stripe = bin();
  const [start, end] = TIP_FACE.u;
  const under = (u) => section(u).base;
  const plateAt = (u, x, depth = 0) => [x, under(u) - depth, zAt(u) - depth * 0.5];
  const along = unit([0, TIP_FACE.y[1] - TIP_FACE.y[0], start - end]);
  const out = [0, along[2], -along[1]];
  const buildPlate = (into, x, u, w, h, d) => block(into, plateAt(u, x, d / 2), [[1, 0, 0], along, out], [w / 2, h / 2, d / 2], ['-w']);
  const tail = FUSE_STATIONS.filter((u) => u >= start);
  const trim = tail.map((u) => {
    const { base, half, edge } = section(u);
    const x = Math.max(0, half - 0.15 * ease(0.7, 1, 1 - (edge - base) * 0.04));
    return { u, x };
  });
  for (const s of SIDES) {
    for (let i = 1; i < trim.length; i += 1) {
      const [a, b] = [trim[i - 1], trim[i]];
      const edge = [a, b].map(({ u, x }) => plateAt(u, s * (x - 0.035), 0.018));
      quad(stripe, [edge[0], edge[1], plateAt(b.u, s * Math.max(0, b.x - 0.112), 0.02),
        plateAt(a.u, s * Math.max(0, a.x - 0.112), 0.02)], out);
    }
    buildPlate(metal, s * 0.57, 20.68, 0.49, 0.72, 0.07);
    for (let i = 0; i < 4; i += 1) buildPlate(recess, s * 0.57, 20.55 + i * 0.079, 0.33, 0.045, 0.085);
    buildPlate(metal, s * 0.31, 21.06, 0.28, 0.46, 0.075);
    for (let i = 0; i < 3; i += 1) buildPlate(recess, s * 0.31, 20.99 + i * 0.068, 0.18, 0.031, 0.087);
    const ou = [12.71, 13.0, 14.0, 16.0, 18.9, 19.95, 20.34];
    for (const n of [0, 1]) {
      const run = ou.map((u, i) => [s * (section(u).half - 0.18 - n * 0.15), under(u) - 0.06 - n * 0.025, zAt(u) + (i === 0 ? 0.16 : 0)]);
      run[0][1] -= 0.52;
      run.slice(1).forEach((p, i) => bar(pipes, run[i], p, 0.043 - n * 0.007, 4));
    }
  }
  buildPlate(metal, 0, 21.23, 0.48, 0.25, 0.075);
  buildPlate(recess, 0, 21.23, 0.23, 0.075, 0.081);
  const round = plateAt(20.62, 0, 0.035);
  const port = cyl(g, 0.195, 0.25, 0.095, skins.wing, ...round, 14, false);
  port.quaternion.setFromUnitVectors(new THREE.Vector3(...UP), new THREE.Vector3(...out));
  cyl(g, 0.14, 0.14, 0.105, skins.grille, ...round, 12, false).quaternion.copy(port.quaternion);

  const cap = FUSE_STATIONS.at(-1);
  const closing = bin();
  const { edge, base, half, top } = section(cap);
  const edgePoint = (s) => flankPoint(cap, base, s);
  const a = edgePoint(-1);
  const b = edgePoint(1);
  quad(closing, [a, b, [half, edge, zAt(cap)], [-half, edge, zAt(cap)]], AFT);
  quad(closing, [[-half, edge, zAt(cap)], [half, edge, zAt(cap)], [0, top, zAt(cap)], [0, top, zAt(cap)]], AFT);

  const window = bin();
  const u = ENGINES.window.u;
  const [wx, wu] = ENGINES.window.half;
  const run = unit([0, under(u + 0.1) - under(u - 0.1), -0.2]);
  const down = [0, run[2], -run[1]];
  block(recess, [0, under(u) - 0.045, zAt(u)], [[1, 0, 0], run, down], [wx + 0.065, wu + 0.065, 0.04], ['-w']);
  for (const s of SIDES) block(window, [s * wx / 2, under(u) - 0.09, zAt(u)], [[1, 0, 0], run, down], [wx / 2 - 0.019, wu, 0.012], ['-w']);
  mesh(g, closing, skins.band, 'rounded-tip-cap');
  mesh(g, metal, skins.housing, 'tip-service-plates');
  mesh(g, recess, skins.grille, 'tip-recesses');
  mesh(g, pipes, skins.wing, 'tip-feed-lines');
  mesh(g, stripe, skins.tip, 'tip-ochre-edge');
  mesh(g, window, lit(LAMP.doorway), 'tip-rear-window');
}

// Exterior paint and service relief

function skinDetails(g, skins, livery) {
  const plates = bin();
  const rims = bin();
  const latches = bin();
  const sides = [
    [9.65, 4.0, 0.82, 0.68], [10.68, 5.73, 1.03, 0.68], [11.8, 4.64, 0.77, 0.66],
    [13.42, 5.22, 0.98, 0.54], [14.56, 6.1, 0.84, 0.46], [18.02, 5.92, 0.79, 0.58],
    [19.06, 6.58, 0.83, 0.49],
  ];
  for (const s of SIDES) {
    sides.forEach(([u, y, w, h], i) => {
      const station = u + (s > 0 ? 0 : (i % 3 - 1) * 0.31);
      const a = flankPoint(station - w / 2, y, s);
      const b = flankPoint(station + w / 2, y, s);
      const c = flankPoint(station, y, s);
      const along = unit(b.map((n, j) => n - a[j]));
      const normal = [s * -along[2], 0, s * along[0]];
      const at = (off, lift) => [c[0] + off * normal[0], c[1] + lift, c[2] + off * normal[2]];
      block(rims, at(0.017, 0), [along, UP, normal], [w / 2 + 0.013, h / 2 + 0.013, 0.013], ['-w', '+u', '-u', '+v', '-v']);
      block(plates, at(0.047, 0), [along, UP, normal], [w / 2, h / 2, 0.019], ['-w']);
      const [lx, ly, lz] = at(0.075, -h * 0.23);
      const grip = [lx + normal[0] * 0.024, ly + 0.022, lz + normal[2] * 0.024];
      block(latches, [lx, ly, lz], [along, UP, normal], [0.079, 0.031, 0.012], ['-w', '-u', '+u']);
      block(latches, grip, [along, UP, normal], [0.057, 0.013, 0.017], ['-w', '-v', '+u', '-u']);
    });
  }

  for (const [u, x, w, h] of [[10.2, 0, 1.2, 0.68], [11.7, -0.48, 0.9, 0.88], [13.2, 0.39, 1.27, 0.92],
    [14.58, -0.24, 1.58, 0.58], [16.24, -0.4, 0.92, 1.25], [17.85, 0.47, 0.73, 1.13], [19.27, -0.11, 1.42, 0.55]]) {
    const face = [[x - w / 2, u - h / 2], [x + w / 2, u - h / 2], [x + w / 2, u + h / 2], [x - w / 2, u + h / 2]];
    const lay = (parts, off, shrink) => quad(parts, face.map(([px, v]) => {
      const xx = mix(px, x, shrink);
      const uu = mix(v, u, shrink);
      return [xx, roofY(xx, uu) + off, zAt(uu)];
    }), UP);
    lay(rims, 0.012, 0);
    lay(plates, 0.02, 0.027);
  }
  mesh(g, rims, skins.dark, 'access-panel-gaskets');
  mesh(g, plates, skins.access, 'worn-access-panels');
  mesh(g, latches, skins.wing, 'access-panel-latches');

  const relief = bin();
  const rail = bin();
  const stamps = bin();
  for (const s of SIDES) {
    for (const [u, x, w, d] of [[2.7, 2.1, 0.73, 1.1],
      [8.9, 3.1, 0.72, 1.03], [11.46, 2.12, 0.77, 1.32], [15.38, 1.85, 0.42, 1.11]]) {
      const c = [s * x, BASE - 0.034, zAt(u)];
      block(relief, c, [[1, 0, 0], [0, 0, 1], DOWN], [w / 2, d / 2, 0.042], ['-w']);
      for (let k = 0; k < 3; k += 1) {
        const z = c[2] + (k - 1) * d * 0.17;
        quad(stamps, [[c[0] - w * 0.35, BASE - 0.078, z], [c[0] + w * 0.15, BASE - 0.078, z],
          [c[0] + w * 0.15, BASE - 0.078, z + 0.026], [c[0] - w * 0.35, BASE - 0.078, z + 0.026]], DOWN);
      }
    }
    for (const x of [2.11, 2.39]) {
      const a = [s * x, BASE - 0.103, zAt(9.8)];
      const b = [s * x, BASE - 0.103, zAt(13.6)];
      bar(rail, a, b, 0.046, 5);
      bar(rail, b, [s * (x - 0.48), BASE - 0.085, zAt(16.0)], 0.046, 5);
    }
  }
  mesh(g, relief, skins.wing, 'rear-service-plates');
  mesh(g, rail, skins.housing, 'rear-conduits');
  mesh(g, stamps, skins.grille, 'rear-panel-grilles');

  const ticks = bin();
  for (let i = 0; i < 14; i += 1) {
    const x = (hash(i, 52) - 0.5) * 6;
    const u = i < 8 ? 10.2 + i * 0.53 : 2.85 + (i - 8) * 0.14;
    if (Math.abs(x) > plateHalf(u) - 0.22) continue;
    const z = zAt(u);
    quad(ticks, [[x, BASE - 0.004, z], [x + 0.12, BASE - 0.004, z],
      [x + 0.12, BASE - 0.004, z + 0.032], [x, BASE - 0.004, z + 0.032]], DOWN);
  }
  mesh(g, ticks, std(livery === 'jango' ? '#A28955' : '#8B4435', { rough: 0.8 }), 'rear-service-ticks');
}

export function build(g, m) {
  const requested = g.userData.livery ?? m?.livery;
  const livery = requested === 'jango' ? 'jango' : 'boba';
  const skins = hullSkins(livery);
  const shell = area(g, 'slave1-skirt-and-fuselage');
  skirt(shell, skins, livery);
  fuselageSkin(shell, skins);
  const poseCanopy = buildCanopy(area(g, 'slave1-canopy-and-sill'), skins);
  const nose = area(g, 'slave1-hood-and-tip');
  doorway(nose, skins);
  tip(nose, skins);
  skinDetails(area(g, 'slave1-exterior-paint'), skins, livery);
  g.userData.poseCanopy = poseCanopy;
  return { livery, skins };
}
