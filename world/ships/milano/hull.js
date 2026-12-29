// Milano's exterior, as Blender models it (blender/ beside this file writes hull.glb; world/ships/blender/README.md
// says how): the shell with its livery, the canopy over the seats, the wings and their blades, the pods'
// nozzles, the gear and the belly door, each on the pivot it turns about. This file paints it by the ship's
// own palette, adds the engines' halos, and poses it: flight turns the wings, blades and nozzles and
// varies the engine and belly lights.
import { THREE, basic, canvasTex, std } from '../../../storyboard/rig.js';
import { read, hull as model, legs } from '../hullglb.js';
import { SWIVEL, WING, BLADES, pose as poseOf, rowAt } from './plan.js';

export { create, shine, stage, SECONDS } from './jump.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const SIDES = [-1, 1];                                // starboard, port
const DOWN = [0, -1, 0];
const BACK = [0, 0, -1];
const FRONT = [0, 0, 1];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const mix = (a, b, t) => a + (b - a) * t;

// The pods (blender/measures.py PODS), port: the pivot, the housing's radius, how far ahead of it the
// intake's face lies, and the nozzle's radius; every nozzle's face lies 1.81 m behind its pivot.
const PODS = [
  { at: [4.27, 3.16, 1.13], r: 1.012, fore: 1.63, nozzle: 0.971, name: 'f' },
  { at: [5.98, 2.30, -5.31], r: 0.727, fore: 1.70, nozzle: 0.698, name: 'r' },
];
const NOZZLE_REACH = 1.81;
const BODY_RINGS = [[1.14, 1.67, 2.15, 0.49], [1.40, 1.48, 0.14, 0.51], [1.66, 1.37, -2.13, 0.54]];
const WING_RINGS = [[1.76, 4, 0.54, 0.50], [3.52, 2, 0.49, 0.46]];  // out, chord line, drop under the lower skin, r
const BLADE_PIVOTS = [[5.73, -0.30, -4.88], [6.10, -0.52, -5.06], [6.47, -0.74, -5.24]];  // in the wing's frame, port
const MACHINERY = ['body', 'wing_s', 'wing_p', 'hatch', ...['s', 'p'].flatMap((side) => [...[1, 2, 3].map((n) => 'blade_' + side + n), ...['f', 'r'].map((at) => 'nozzle_' + side + at)])];  // the nodes whose grey plant is plated
const WING_BOX = { out: [-0.76, 7.36], up: [-1.09, 0.86], z: [-5.89, 4.82] };          // the wing's loose box, its frame

// The wing's sections (out, trailing, leading, upper crown, lower crown) and chord lines, as measures.py has them.
const WING_STATIONS = [
  [-0.76, -4.16, 4.82, 0.86, -0.36],
  [0.38, -4.42, 3.91, 0.85, -0.68],
  [1.61, -4.42, 2.35, 0.62, -0.76],
  [2.89, -4.96, 1.07, 0.47, -0.62],
  [4.30, -5.36, -0.35, 0.38, -0.48],
  [5.61, -5.73, -1.95, 0.28, -0.37],
  [6.74, -5.89, -3.31, 0.20, -0.26],
  [7.36, -5.44, -4.54, 0.105, -0.12],
];
const CHORD = [0, 0.065, 0.29, 0.61, 0.88, 1];
const LOWER = [0.15, 0.48, 0.86, 1, 0.52, 0.06];
const lowerSkin = (side, x, n) => {
  const [, trailing, leading, , lo] = rowAt(WING_STATIONS, x);
  return [side * x, lo * LOWER[n], mix(leading, trailing, CHORD[n])];
};

// The paints, by the model's material names: today's hull colours, painted satin with the code-built hull's
// lift so the machinery reads light grey and the body's slate as in frame 01; only the chrome bare metal; the canopy's glass the ship's own see-through pane with its rim sheen; the engines' glowing
// faces and rings the ship's own unlit materials, which burn() drives.
function paints() {
  const paint = (color, metal = 0.19, rough = 0.57, glow = 0.2) => ({ color, rough, metal, glow, kind: 'paint' });
  // The skin as worn painted plate (hullglb.js, "Plating"): a hard-flown Ravager ship. The badge, the
  // stripes and the edges are painted on the plate under them, with no sheets of their own; the seats,
  // the legs, the ribs and the dark gaps stay plain.
  const plate = (color, metal, how) => ({ plain: paint(color, metal), plated: { finish: 'weathered', tint: 1.15, mirror: 0.65, sheet: 0.8, ...how } });
  const badge = (color, metal) => plate(color, metal, { layout: false });
  const glass = std('#425C70', { rough: 0.19, metal: 0, flat: false, opacity: 0.25 });
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);
      outgoingLight += vec3(0.15, 0.21, 0.26) * (0.33 + rim * 0.67);
      diffuseColor.a += rim * 0.42;
      #include <opaque_fragment>`);
  };
  const hot = basic('#505D70');
  hot.map = enginePaint();
  const ring = basic('#7D94AB');
  return {
    hot, ring, glass,
    by: {
      gold: plate('#BE8346'), gold_shade: plate('#94643D'), slate: plate('#465769'), blue: plate('#4E627B'),
      blue_light: plate('#65778A'), wing: plate('#4D627A'), stripe: badge('#D4CEBF', 0.13), edge: badge('#B56A38'),
      navy: badge('#243449', 0.1), red: badge('#843C37', 0.1), yellow: badge('#B69A60', 0.1),
      seam: paint('#2F3B4A', 0.1, 0.7), seam_gold: paint('#724F2A', 0.1, 0.7),
      dark: paint('#3C4750', 0.1, 0.66, 0.26), gap: paint('#28343E', 0.07, 0.7, 0.27), seal: paint('#263440', 0.1, 0.7, 0.3),
      plant: { plain: paint('#72777A', 0.28, 0.55, 0.22), plated: { finish: 'weathered', tint: 1, metal: 0.45, sheet: 0.65, nodes: MACHINERY } }, rib: paint('#9A9D9D', 0.26, 0.5, 0.22),
      chrome: { color: '#B5BCC2', rough: 0.35, metal: 0.6, kind: 'metal' }, heat: paint('#6E5F55', 0.28, 0.6, 0.2),
      floor: paint('#535D67', 0.1, 0.7), leather: paint('#996344', 0.03, 0.62), harness: paint('#405978', 0.04, 0.7),
      window: { color: '#527084', kind: 'glass' }, lamp: basic('#E7C095'),
      glass, lit_engine: hot, lit_ring: ring,
    },
  };
}

// The glowing faces' picture, as the code-built hull had it: white at the heart through ice blue to a dark rim.
let engineTexture;
function enginePaint() {
  engineTexture ??= canvasTex(128, 128, (pen) => {
    const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, '#FFFFFF');
    glow.addColorStop(0.34, '#DFEEFF');
    glow.addColorStop(0.65, '#9BD2FF');
    glow.addColorStop(0.83, '#5E9DF8');
    glow.addColorStop(0.94, '#326196');
    glow.addColorStop(1, '#192C49');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 128, 128);
  });
  return engineTexture.clone();
}

// Lays the picture on each flat disc of a glowing mesh: the model's UVs are in metres, so each disc (the
// triangles that share corners) is given UVs across its own face, its centre at the middle of the picture.
function radial(mesh) {
  const geometry = mesh.geometry.clone();
  const position = geometry.attributes.position;
  const count = position.count;
  const key = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1000)).join(',');
  const root = Array.from({ length: count }, (_, i) => i);
  const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  const join = (a, b) => { root[find(a)] = find(b); };
  const first = new Map();
  for (let i = 0; i < count; i += 1) {
    const k = key(i);
    if (first.has(k)) join(i, first.get(k));
    else first.set(k, i);
  }
  const index = geometry.index ? geometry.index.array : Array.from({ length: count }, (_, i) => i);
  for (let t = 0; t < index.length; t += 3) {
    join(index[t], index[t + 1]);
    join(index[t], index[t + 2]);
  }
  const discs = new Map();
  for (let i = 0; i < count; i += 1) {
    const disc = find(i);
    if (!discs.has(disc)) discs.set(disc, []);
    discs.get(disc).push(i);
  }
  const at = (i) => new THREE.Vector3().fromBufferAttribute(position, i);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const triangle = new Map();
  for (let t = 0; t < index.length; t += 3) if (!triangle.has(find(index[t]))) triangle.set(find(index[t]), [index[t], index[t + 1], index[t + 2]]);
  for (const [disc, members] of discs) {
    const centre = new THREE.Vector3();
    for (const i of members) centre.add(at(i));
    centre.divideScalar(members.length);
    const [a, b, c] = (triangle.get(disc) ?? [members[0], members[0], members[0]]).map(at);
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const across = Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(across, normal).normalize();
    const v = new THREE.Vector3().crossVectors(normal, u);
    let reach = 1e-6;
    for (const i of members) reach = Math.max(reach, at(i).sub(centre).length());
    for (const i of members) {
      const off = at(i).sub(centre);
      uv.setXY(i, 0.5 + off.dot(u) / (2 * reach), 0.5 + off.dot(v) / (2 * reach));
    }
  }
  geometry.setAttribute('uv', uv);
  mesh.geometry = geometry;
}

// A soft additive glow over each glowing face, as the code-built hull has it.
let hazeTexture;
function haze(parent, centre, facing, diameter, material) {
  if (!hazeTexture) {
    hazeTexture = canvasTex(96, 96, (pen) => {
      const falloff = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
      falloff.addColorStop(0, 'rgba(213,238,255,0.86)');
      falloff.addColorStop(0.40, 'rgba(138,192,255,0.43)');
      falloff.addColorStop(0.70, 'rgba(108,164,239,0.12)');
      falloff.addColorStop(1, 'rgba(108,164,239,0)');
      pen.fillStyle = falloff;
      pen.fillRect(0, 0, 96, 96);
    });
  }
  material.map ??= hazeTexture.clone();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), material);
  halo.name = 'milano-halo';
  halo.castShadow = false;
  halo.position.set(...centre);
  halo.quaternion.setFromUnitVectors(new THREE.Vector3(...FRONT), new THREE.Vector3(...facing));
  parent.add(halo);
  return halo;
}

// Turns a mesh's own copy of its shape by `matrix` (in its parent's frame) and leaves the mesh unturned, so
// its box stays tight in the frame it turns in, as the code-built parts' boxes were.
function bake(mesh, matrix) {
  mesh.updateMatrix();
  mesh.geometry = mesh.geometry.clone().applyMatrix4(matrix.clone().multiply(mesh.matrix));
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
}

// An invisible box at the wing's loose corners, so the wing measures as the code-built one did (sizes.json).
function bounds(wing, side) {
  const [x0, x1] = WING_BOX.out.map((x) => side * x);
  const geometry = new THREE.BoxGeometry(Math.abs(x1 - x0), WING_BOX.up[1] - WING_BOX.up[0], WING_BOX.z[1] - WING_BOX.z[0]);
  geometry.translate((x0 + x1) / 2, (WING_BOX.up[0] + WING_BOX.up[1]) / 2, (WING_BOX.z[0] + WING_BOX.z[1]) / 2);
  const box = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ visible: false }));
  box.name = 'milano-wing-bounds';
  box.raycast = () => {};
  wing.add(box);
}

export function build(g) {
  const { hot, ring, by } = paints();
  const made = model(g, BYTES, by, { wear: 'clean' });
  const { nodes } = made;
  made.root.traverse((child) => { if (child.isMesh && child.material === hot) radial(child); });
  const body = nodes.body;
  // The shell's own meshes, under the name the tests and the boarding lane look for.
  const exterior = new THREE.Group();
  exterior.name = 'milano-exterior';
  for (const child of [...body.children]) if (child.isMesh) exterior.add(child);
  body.add(exterior);
  const halo = basic('#B3D6FF', { opacity: 0, additive: true, fog: false });
  const halos = [];

  // The wings are modelled raised to the berth's V: turn them flat once in their own frames and hold the
  // raise on the node, so the pose turns them as the code-built wings were turned.
  const wings = SIDES.map((side) => {
    const wing = nodes[side < 0 ? 'wing_s' : 'wing_p'];
    const flat = new THREE.Matrix4().makeRotationZ(-side * WING.rest);
    for (const child of [...wing.children]) {
      if (child.isMesh) bake(child, flat);
      else child.applyMatrix4(flat);
    }
    wing.rotation.z = side * WING.rest;
    bounds(wing, side);
    for (const [out, chord, drop, r] of WING_RINGS) {
      halos.push(haze(wing, add(lowerSkin(side, out, chord), DOWN, drop + 0.101), DOWN, r * 2.22, halo));
    }
    return wing;
  });
  // Each blade in a holder at its pivot, turned as the code-built blades were; the model's blade inside it.
  const blades = wings.flatMap((wing, i) => BLADE_PIVOTS.map(([x, y, z], j) => {
    const side = SIDES[i];
    const holder = new THREE.Group();
    holder.name = 'milano-blade';
    holder.position.set(side * x, y, z);
    holder.userData.blade = nodes[(side < 0 ? 'blade_s' : 'blade_p') + (j + 1)];
    wing.add(holder);
    return holder;
  }));
  // The nozzles turn on their own nodes; the intakes are fixed to the body.
  const pods = [];
  for (const side of SIDES) {
    for (const { at: [x, y, z], r, fore, nozzle, name } of PODS) {
      halos.push(haze(body, [side * x, y, z + fore + 0.022], FRONT, r * 2.15, halo));
      const node = nodes['nozzle_' + (side < 0 ? 's' : 'p') + name];
      halos.push(haze(node, [0, 0, -(NOZZLE_REACH + 0.022)], BACK, nozzle * 2.15, halo));
      pods.push(node);
    }
    for (const [x, y, z, r] of BODY_RINGS) halos.push(haze(body, [side * x, y - 0.101, z], DOWN, r * 2.22, halo));
  }
  // The legs fold into the body as it lifts; each a direct child of the ship, where the flight looks.
  const gear = legs(made, { gear_fp: [1.82, 2.72, 9.2], gear_fs: [-1.82, 2.72, 9.2], gear_rp: [2.55, 1.58, -2.2], gear_rs: [-2.55, 1.58, -2.2] });
  for (const group of Object.values(gear)) {
    group.name = 'milano-landing-gear';
    g.add(group);
    const foot = new THREE.Box3().setFromObject(group).min.y;  // a pad modelled into the deck stands on it instead
    if (foot < 0) group.children[0].position.y -= foot;
  }

  const dim = new THREE.Color('#505D70');
  const soft = new THREE.Color('#7D94AB');
  const bright = new THREE.Color('#F4FAFF');
  const kit = { k: 0, s: 0, level: 0 };
  kit.pose = (k, s = 0) => {
    const { raise, fan, blades: turns } = poseOf(k);
    const liftCant = Math.min(1, raise / WING.lift);
    SIDES.forEach((side, i) => {
      wings[i].rotation.z = side * raise;
      turns.forEach((turn, j) => {
        const blade = blades[i * turns.length + j];
        blade.rotation.y = side * turn;
        blade.rotation.z = side * mix(BLADES.rise[j], BLADES.liftRise[j], liftCant) * fan;
      });
    });
    for (const node of pods) node.rotation.x = -SWIVEL * s;
    kit.k = k;
    kit.s = s;
  };
  kit.burn = (level) => {
    const power = THREE.MathUtils.clamp(level, 0, 1);
    const lit = power > 0.02 ? 0.28 + 0.72 * power : 0;
    hot.color.copy(dim).lerp(bright, lit);
    ring.color.copy(soft).lerp(bright, lit);
    halo.opacity = 0.73 * lit;
    for (const glow of halos) glow.visible = lit > 0;
    kit.level = level;
  };
  g.userData.milano = kit;
  kit.pose(0, 0);
  // At rest each holder stands as the model's stowed blade does: put the blade in it unmoved.
  for (const holder of blades) {
    const blade = holder.userData.blade;
    delete holder.userData.blade;
    holder.updateMatrix();
    blade.updateMatrix();
    const local = holder.matrix.clone().invert().multiply(blade.matrix);
    for (const child of blade.children) if (child.isMesh) bake(child, local);
    blade.position.set(0, 0, 0);
    blade.quaternion.identity();
    holder.add(blade);
  }
  kit.burn(0);
  return { body: g, wings, blades, pods, windowCover: nodes.canopy, hatch: nodes.hatch };
}
