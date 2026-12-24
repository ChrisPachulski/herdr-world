// The station the hangar belongs to, seen through its glass: the hangar is one end of it. Behind
// the stores rises the station's tower, and from its top a spine runs back to the hub of the
// habitat ring, which turns slowly for its gravity, its windows lit, with solar wings spread
// either side. From the hall's flanks two docking arms climb away, each ending in a lit dock.
// Nav lights blink along all of it (red to port, green to starboard, white strobes on the tips)
// and shuttles ply between the docks, the hub and the lanes out to the rest of the system.
// Nothing stands where the hangar's ships fly out: they leave by the mouth, toward -z; all of
// this lies the other way and to the sides. Everything moves by the clock. The hardware is
// modelled in Blender (world/blender/station: station.glb, and craft.glb's shuttle), built in
// place in the hall's frame; this file paints it, lights it and moves it.
import { THREE } from '../storyboard/rig.js';
import { CZ, DOCK_ARMS } from './bowl.js';
import { TAU } from './heavens.js';
import { softDot } from './sky.js';
import { LEAN } from './lean.js';
import { whole, piece, paint, finish, lamp } from './blender/models.js';

const HUB = new THREE.Vector3(0, 118, 387);         // the habitat ring's hub (measures.py HUB)
const RING = { r: 175, tube: 12, spin: 150 };       // spin: seconds for one turn
const WING = { to: 480 };
const TOWER = { top: 132, z: 67 };
const ARMS = DOCK_ARMS.map(({ side, root, tip }) => ({ side, root: new THREE.Vector3(...root), tip: new THREE.Vector3(...tip) }));

// A paint outside the hall: lit by the sun alone (there is no hangar to mirror), never fogged,
// giving off a little of its own colour so the side away from the sun does not sink into black.
// Plain: the wear's grime, at any grain that suits plates seen from 100 to 600 m, reads as smoke
// over a dock's face; the shade Blender baked gives the plates their play of light.
function outside(rgb, { rough, metal, glow = 0.06, ...rest }) {
  const material = finish(new THREE.Color().setRGB(...rgb), null, { rough, metal, glow, plain: true, ...rest });
  material.fog = false;
  return material;
}

// Something lit from inside, at a strength that reads as lit from the plaza at night and stays
// under the hall's bloom (glow.js: it takes what is brighter than about 0.97).
function lit(rgb, strength) {
  return lamp(new THREE.Color().setRGB(...rgb.map((c) => c * strength)));
}

// The station's paints, by the names measures.py gives them.
function stationPaints() {
  return {
    hull: outside([0.36, 0.39, 0.44], { rough: 0.5, metal: 0.3 }),
    hull_light: outside([0.55, 0.58, 0.62], { rough: 0.45, metal: 0.3 }),
    hull_dark: outside([0.16, 0.18, 0.22], { rough: 0.6, metal: 0.3 }),
    frame: outside([0.42, 0.45, 0.5], { rough: 0.5, metal: 0.4 }),
    radiator: outside([0.79, 0.81, 0.85], { rough: 0.3, metal: 0.5 }),
    gold: outside([0.72, 0.55, 0.2], { rough: 0.4, metal: 0.6 }),
    cells: outside([0.04, 0.09, 0.22], { rough: 0.3, metal: 0.3, glow: 0.25 }),
    cell_grid: outside([0.54, 0.6, 0.69], { rough: 0.35, metal: 0.5 }),
    window: lit([1.0, 0.85, 0.63], 0.8),
    window_cool: lit([0.66, 0.86, 1.0], 0.75),
    window_off: outside([0.05, 0.06, 0.08], { rough: 0.1, metal: 0 }),
    collar: lit([0.49, 0.8, 1.0], 1),
  };
}

// The shuttle's paints (craft/measures.py).
export function shuttlePaints() {
  return {
    shell: outside([0.8, 0.82, 0.85], { rough: 0.4, metal: 0.3 }),
    shell_dark: outside([0.22, 0.25, 0.3], { rough: 0.5, metal: 0.3 }),
    frame: outside([0.42, 0.45, 0.5], { rough: 0.5, metal: 0.4 }),
    dark: outside([0.015, 0.02, 0.025], { rough: 0.8, metal: 0.1 }),
    window: outside([0.01, 0.012, 0.016], { rough: 0.05, metal: 0 }),
    accent: outside([0.85, 0.35, 0.1], { rough: 0.5, metal: 0.2, glow: 0.1 }),
    engine: lit([0.56, 0.84, 1.0], 1),
  };
}

export const glowing = (size, color) => new THREE.PointsMaterial({ map: softDot(), color, size, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });

export function buildStation(scene, { lean = LEAN } = {}) {
  const g = new THREE.Group();
  g.name = 'station';
  scene.add(g);
  const lights = [];                                 // [position, colour, period, phase, duty]
  const blink = (p, color, period = 1.6, phase = 0, duty = 0.18) => lights.push([p.clone(), new THREE.Color(color), period, phase, duty]);

  // The hardware, every node where Blender built it: the tower and its mast, the spine with its
  // modules and radiators, the solar wings, the docking arms and their docks, and the wheel,
  // whose node stands on the hub and turns about z.
  const model = paint(whole('station'), stationPaints());
  for (const node of [...model.children]) g.add(node);
  const wheel = g.getObjectByName('wheel');
  wheel.userData.keep = true;                       // it turns: merged on its own, not into the frame

  // The tower's mast: a strobe on its top and a red light in front of its lamp housing.
  blink(new THREE.Vector3(0, TOWER.top + 46.5, TOWER.z), '#FFFFFF', 2.2, 0, 0.08);
  blink(new THREE.Vector3(0, TOWER.top + 30, TOWER.z - 0.8), '#FF3B30', 1.8, 0.4, 0.5);

  // The spine's radiator fins, a light on each one's outer rib.
  const spineFrom = new THREE.Vector3(0, TOWER.top - 18, TOWER.z);
  for (let k = 1; k < 5; k += 1) {
    const p = spineFrom.clone().lerp(HUB, k / 5);
    for (const s of [-1, 1]) blink(p.clone().add(new THREE.Vector3(s * 56, 0, 16)), s < 0 ? '#FF3B30' : '#3BFF6A', 1.4, k * 0.3, 0.5);
  }

  // The amber lights round the wheel's rim, turning with it.
  const rim = [];
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    rim.push(new THREE.Vector3(Math.cos(a) * (RING.r + RING.tube + 0.5), Math.sin(a) * (RING.r + RING.tube + 0.5), 0));
  }
  wheel.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(rim), glowing(6, '#FFB627')));

  // The wing tips, and the docking arms' port and starboard lights and the strobes on their docks.
  for (const s of [-1, 1]) {
    blink(HUB.clone().add(new THREE.Vector3(s * (WING.to + 2), 0, 0)), s < 0 ? '#FF3B30' : '#3BFF6A', 1.2, s < 0 ? 0 : 0.6, 0.5);
    blink(HUB.clone().add(new THREE.Vector3(s * (WING.to + 2), 3, 0)), '#FFFFFF', 2.6, 1.1, 0.06);
  }
  for (const arm of ARMS) {
    const out = arm.tip.clone().sub(arm.root).normalize();
    const dock1 = arm.tip.clone().addScaledVector(out, 34);
    const portSide = arm.side < 0 ? '#FF3B30' : '#3BFF6A';
    for (let k = 1; k <= 4; k += 1) blink(arm.root.clone().lerp(arm.tip, k / 4.2).add(new THREE.Vector3(0, 3.5, 0)), portSide, 1.6, k * 0.22, 0.4);
    blink(dock1.clone().addScaledVector(out, 4).add(new THREE.Vector3(0, 9.5, 0)), '#FFFFFF', 2.0, arm.side * 0.5, 0.07);
  }

  // The nav lights, as one set of points whose colours are switched by the clock.
  const navGeometry = new THREE.BufferGeometry();
  const navAt = new Float32Array(lights.length * 3);
  const navColour = new Float32Array(lights.length * 3);
  lights.forEach(([p], i) => navAt.set([p.x, p.y, p.z], i * 3));
  navGeometry.setAttribute('position', new THREE.BufferAttribute(navAt, 3));
  navGeometry.setAttribute('color', new THREE.BufferAttribute(navColour, 3));
  const navMaterial = glowing(9, '#FFFFFF');
  navMaterial.vertexColors = true;
  const nav = new THREE.Points(navGeometry, navMaterial);
  nav.frustumCulled = false;
  g.add(nav);

  // Shuttles on their rounds, each on a closed loop that keeps clear of the hall and of the
  // mouth. The five share one model, drawn as one instanced mesh per paint; each keeps an empty
  // node that flies the loop and carries its plume, a glow behind each engine, and its strobe.
  const loops = [
    [[-300, 74, CZ + 104], [-250, 130, 120], [-90, 150, HUB.z - 40], [-40, 120, HUB.z - 20], [-160, 100, 160], [-320, 64, CZ + 60]],
    [[300, 74, CZ + 104], [260, 150, 150], [60, 160, HUB.z - 60], [40, 124, HUB.z - 24], [180, 104, 130], [320, 64, CZ + 60]],
    [[0, 140, TOWER.z + 30], [-180, 210, 520], [-700, 320, 1400], [-200, 260, 900], [60, 170, 300]],
    [[-40, 90, HUB.z + 230], [-260, 40, HUB.z + 120], [-260, 200, HUB.z - 60], [40, 260, HUB.z + 40], [260, 140, HUB.z + 200]],
    [[340, 90, CZ + 40], [600, 160, -200], [900, 300, -500], [620, 220, 80], [400, 120, 120]],
  ].map((points, i) => ({ curve: new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, 'centripetal'), period: 95 + i * 23, phase: i * 0.37 }));
  const shuttle = paint(piece('craft', 'shuttle'), shuttlePaints());
  mergeByPaint(shuttle);
  const fleet = new THREE.Group();
  fleet.name = 'shuttles';
  fleet.userData.keep = true;                       // they fly: left out of the frame's merge
  for (const mesh of shuttle.children) {
    const many = new THREE.InstancedMesh(mesh.geometry, mesh.material, loops.length);
    many.frustumCulled = false;                     // the five are spread over kilometres
    fleet.add(many);
  }
  g.add(fleet);
  const plumeAt = [new THREE.Vector3(-1.5, 0.1, -6.6), new THREE.Vector3(1.5, 0.1, -6.6)];
  const shuttles = loops.map((loop, i) => {
    const craft = new THREE.Group();
    craft.name = `shuttle ${i}`;
    craft.userData.keep = true;                     // it flies: left out of the frame's merge
    const plume = new THREE.Points(new THREE.BufferGeometry().setFromPoints(plumeAt), glowing(11, '#9CDCFF'));
    plume.frustumCulled = false;
    craft.add(plume);
    const strobe = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.6, 0)]), glowing(10, '#FFFFFF'));
    strobe.frustumCulled = false;
    craft.add(strobe);
    g.add(craft);
    return { craft, strobe, loop };
  });

  const ahead = new THREE.Vector3();
  function tick(seconds) {
    wheel.rotation.z = (TAU * seconds) / RING.spin;
    lights.forEach(([, color, period, phase, duty], i) => {
      const on = ((seconds / period + phase) % 1 + 1) % 1 < duty ? 1 : 0.06;
      navColour.set([color.r * on, color.g * on, color.b * on], i * 3);
    });
    navGeometry.attributes.color.needsUpdate = true;
    shuttles.forEach(({ craft, strobe, loop }, i) => {
      const t = ((seconds / loop.period + loop.phase) % 1 + 1) % 1;
      loop.curve.getPointAt(t, craft.position);
      loop.curve.getPointAt((t + 0.002) % 1, ahead);
      craft.lookAt(ahead);
      craft.updateMatrix();
      for (const many of fleet.children) many.setMatrixAt(i, craft.matrix);
      strobe.visible = ((seconds + loop.phase * 3) % 1.4) < 0.1;
    });
    for (const many of fleet.children) many.instanceMatrix.needsUpdate = true;
  }
  tick(Date.now() / 1000);
  if (lean) leanStation(g);
  return { tick, group: g };
}

// The station's fixed frame (its tower, spine, wings and arms, some 77,000 triangles in dozens of
// meshes) merged into one mesh per paint, and the turning wheel merged on its own the same way:
// the same triangles in a handful of draws. The shuttles are instanced already.
export function leanStation(group) {
  const wheel = group.getObjectByName('wheel');
  return mergeByPaint(group) + mergeByPaint(wheel);
}

// Every mesh under root that is not under a node kept apart (userData.keep) becomes part of one
// mesh per material in root's own frame, keeping its baked shade (the 'color' attribute) and its
// uv, which baykit.js's merge drops. Returns how many meshes it made.
export function mergeByPaint(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const kept = (object) => {
    for (let o = object; o && o !== root; o = o.parent) if (o.userData.keep) return true;
    return false;
  };
  const lists = new Map();
  const gone = [];
  root.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh || kept(object)) return;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    if (!lists.has(object.material)) lists.set(object.material, []);
    lists.get(object.material).push(geometry);
    gone.push(object);
  });
  for (const object of gone) object.removeFromParent();
  for (const [material, list] of lists) {
    const vertices = list.reduce((sum, geometry) => sum + geometry.attributes.position.count, 0);
    const indices = list.reduce((sum, geometry) => sum + (geometry.index ? geometry.index.count : geometry.attributes.position.count), 0);
    const position = new Float32Array(vertices * 3);
    const normal = new Float32Array(vertices * 3);
    const color = new Float32Array(vertices * 3).fill(1);
    const uv = new Float32Array(vertices * 2);
    const index = new Uint32Array(indices);
    let at = 0;
    let to = 0;
    for (const geometry of list) {
      const { position: p, normal: n, color: c, uv: u } = geometry.attributes;
      for (let i = 0; i < p.count; i += 1) {
        position.set([p.getX(i), p.getY(i), p.getZ(i)], (at + i) * 3);
        if (n) normal.set([n.getX(i), n.getY(i), n.getZ(i)], (at + i) * 3);
        if (c) color.set([c.getX(i), c.getY(i), c.getZ(i)], (at + i) * 3);
        if (u) uv.set([u.getX(i), u.getY(i)], (at + i) * 2);
      }
      if (geometry.index) for (let i = 0; i < geometry.index.count; i += 1) index[to + i] = at + geometry.index.getX(i);
      else for (let i = 0; i < p.count; i += 1) index[to + i] = at + i;
      to += geometry.index ? geometry.index.count : p.count;
      at += p.count;
      geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    root.add(new THREE.Mesh(geometry, material));
  }
  for (const node of [...root.children]) if (node.isGroup && !node.children.length && !node.userData.keep) node.removeFromParent();
  return lists.size;
}
