// The station the hangar belongs to, seen through its glass: the hangar is one end of it. Behind
// the stores rises the station's tower, and from its top a spine runs back to the hub of the
// habitat ring, which turns slowly for its gravity, its windows lit, with solar wings spread
// either side. From the hall's flanks two docking arms climb away, each ending in a lit dock.
// Nav lights blink along all of it (red to port, green to starboard, white strobes on the tips)
// and shuttles ply between the docks, the hub and the lanes out to the rest of the system.
// Nothing stands where the hangar's ships fly out: they leave by the mouth, toward -z; all of
// this lies the other way and to the sides. Everything moves by the clock.
import { THREE, std, canvasTex } from '../storyboard/rig.js';
import { NEAR, CZ, DOOR, DOCK_ARMS } from './bowl.js';
import { TAU, seeded } from './heavens.js';
import { softDot } from './sky.js';
import { merge } from './baykit.js';
import { LEAN } from './lean.js';

const BACK = NEAR + DOOR.deep + 3;                  // the stores' back wall
const ROOF = DOOR.h + 20.5;                         // the stores block's roof
const HUB = new THREE.Vector3(0, 118, BACK + 310);  // the habitat ring's hub
const RING = { r: 175, tube: 12, spin: 150 };       // spin: seconds for one turn
const WING = { from: 205, to: 480, wide: 74, gap: 6, panels: 4 };
const TOWER = { r: 10, top: 132, z: BACK - 10 };
const ARMS = DOCK_ARMS.map(({ side, root, tip }) => ({ side, root: new THREE.Vector3(...root), tip: new THREE.Vector3(...tip) }));

// A hull's skin: plates with seams and rows of small windows; `lit` draws only the windows.
function hull(lit, seed, rows = 5) {
  const rand = seeded(seed);
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = lit ? '#000000' : '#5A626E';
    g.fillRect(0, 0, w, h);
    if (!lit) {
      for (let i = 0; i < 40; i += 1) {
        g.fillStyle = rand() < 0.5 ? '#4E5662' : '#666E7A';
        g.fillRect(rand() * w, rand() * h, 30 + rand() * 90, 20 + rand() * 50);
      }
      g.fillStyle = '#2E343C';
      for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h);
      for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 2);
    }
    for (let r = 0; r < rows; r += 1) {
      const y = h * ((r + 0.7) / (rows + 0.4));
      for (let x = 6; x < w - 6; x += 14) {
        const on = rand() < 0.62;
        const warm = rand() < 0.6;
        g.fillStyle = on ? (warm ? '#FFD9A0' : '#A8DCFF') : lit ? '#000000' : '#1A1E24';
        g.fillRect(x, y, 8, 6);
      }
    }
  });
}
function skin(seed, rows, repeat) {
  const map = hull(false, seed, rows);
  const glowMap = hull(true, seed, rows);
  for (const m of [map, glowMap]) {
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.repeat.set(...repeat);
  }
  return new THREE.MeshStandardMaterial({ map, emissiveMap: glowMap, emissive: '#FFFFFF', emissiveIntensity: 1.6, roughness: 0.55, metalness: 0.5, fog: false });
}

// Solar cells, dark blue under a fine silver grid.
function cells() {
  const map = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0E1C3C';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1A2E5C';
    for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) g.fillRect(x + 2, y + 2, 28, 28);
    g.fillStyle = '#8A98B0';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 2, h);
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A beam from a to b, `w` thick, as a box.
function beam(parent, a, b, w, material) {
  const length = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, w, length), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.lookAt(b);
  parent.add(mesh);
  return mesh;
}

// A cylinder from a to b, radius r.
function can(parent, a, b, r, material, sides = 24) {
  const length = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, sides, 1), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  parent.add(mesh);
  return mesh;
}

// A square lattice truss from a to b, `span` across, braced every `bay` metres.
function truss(parent, a, b, span, bay, material) {
  const dir = b.clone().sub(a).normalize();
  const u = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(u, dir).normalize();
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => u.clone().multiplyScalar((i * span) / 2).addScaledVector(v, (j * span) / 2));
  for (const c of corners) beam(parent, a.clone().add(c), b.clone().add(c), 0.7, material);
  const n = Math.max(1, Math.round(a.distanceTo(b) / bay));
  for (let k = 0; k <= n; k += 1) {
    const p = a.clone().lerp(b, k / n);
    for (let i = 0; i < 4; i += 1) {
      const c0 = p.clone().add(corners[i]);
      const c1 = p.clone().add(corners[(i + 1) % 4]);
      beam(parent, c0, c1, 0.45, material);
      if (k < n) beam(parent, c0, a.clone().lerp(b, (k + 1) / n).add(corners[(i + 1) % 4]), 0.35, material);
    }
  }
}

export function buildStation(scene, { lean = LEAN } = {}) {
  const g = new THREE.Group();
  g.name = 'station';
  scene.add(g);
  const frame = std('#6B7380', { rough: 0.5, metal: 0.7 });
  frame.fog = false;
  const dark = std('#2E343C', { rough: 0.6, metal: 0.6 });
  dark.fog = false;
  const lights = [];                                 // [position, colour, period, phase, duty]
  const blink = (p, color, period = 1.6, phase = 0, duty = 0.18) => lights.push([p.clone(), new THREE.Color(color), period, phase, duty]);

  // The tower behind the stores: modules stacked up from the stores' roof, a collar of lit
  // windows on each, and a mast with a strobe at its top.
  const towerSkin = skin(5, 3, [2, 1]);
  const levels = [[ROOF, ROOF + 22, TOWER.r + 3], [ROOF + 23, ROOF + 48, TOWER.r], [ROOF + 49, TOWER.top, TOWER.r + 5]];
  for (const [y0, y1, r] of levels) {
    can(g, new THREE.Vector3(0, y0, TOWER.z), new THREE.Vector3(0, y1, TOWER.z), r, towerSkin, 32);
    can(g, new THREE.Vector3(0, y1 - 0.6, TOWER.z), new THREE.Vector3(0, y1 + 0.6, TOWER.z), r + 1.4, dark, 32);
  }
  can(g, new THREE.Vector3(0, TOWER.top, TOWER.z), new THREE.Vector3(0, TOWER.top + 46, TOWER.z), 0.8, frame, 8);
  blink(new THREE.Vector3(0, TOWER.top + 46.5, TOWER.z), '#FFFFFF', 2.2, 0, 0.08);
  blink(new THREE.Vector3(0, TOWER.top + 30, TOWER.z), '#FF3B30', 1.8, 0.4, 0.5);

  // The spine back to the hub, with radiator fins and a few modules along it.
  const spineFrom = new THREE.Vector3(0, TOWER.top - 18, TOWER.z);
  const spineTo = HUB.clone();
  can(g, spineFrom, spineTo, 6.5, skin(11, 2, [10, 1]), 24);
  for (let k = 1; k < 5; k += 1) {
    const p = spineFrom.clone().lerp(spineTo, k / 5);
    can(g, p.clone().add(new THREE.Vector3(0, 0, -9)), p.clone().add(new THREE.Vector3(0, 0, 9)), 10, skin(20 + k, 3, [3, 1]), 28);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(46, 0.5, 14), std('#C9CFD8', { rough: 0.3, metal: 0.8 }));
      fin.material.fog = false;
      fin.position.copy(p).add(new THREE.Vector3(s * 33, 0, 16));
      g.add(fin);
      blink(p.clone().add(new THREE.Vector3(s * 56, 0, 16)), s < 0 ? '#FF3B30' : '#3BFF6A', 1.4, k * 0.3, 0.5);
    }
  }

  // The habitat ring on its spokes, turning about the spine.
  const wheel = new THREE.Group();
  wheel.userData.keep = true;                       // it turns: left out of leanStation's merge
  wheel.position.copy(HUB);
  g.add(wheel);
  const ringSkin = skin(31, 4, [60, 1]);
  const torus = new THREE.Mesh(new THREE.TorusGeometry(RING.r, RING.tube, 24, 180), ringSkin);
  wheel.add(torus);
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU;
    can(wheel, new THREE.Vector3(Math.cos(a) * 16, Math.sin(a) * 16, 0), new THREE.Vector3(Math.cos(a) * (RING.r - RING.tube + 1), Math.sin(a) * (RING.r - RING.tube + 1), 0), 3.2, frame, 12);
  }
  can(wheel, new THREE.Vector3(0, 0, -14), new THREE.Vector3(0, 0, 14), 18, skin(37, 3, [5, 1]), 32);
  const rim = [];
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    rim.push(new THREE.Vector3(Math.cos(a) * (RING.r + RING.tube + 0.5), Math.sin(a) * (RING.r + RING.tube + 0.5), 0));
  }

  // Solar wings either side of the hub, in panels on a mast.
  const cellMap = cells();
  for (const s of [-1, 1]) {
    const mast = beam(g, HUB.clone().add(new THREE.Vector3(s * 22, 0, 0)), HUB.clone().add(new THREE.Vector3(s * WING.to, 0, 0)), 2.2, frame);
    mast.userData.keep = true;                      // it runs through the panels' plane: merged, the line where it meets them would tip
    const each = (WING.to - WING.from - WING.gap * (WING.panels - 1)) / WING.panels;
    for (let k = 0; k < WING.panels; k += 1) {
      const x0 = WING.from + k * (each + WING.gap);
      const map = cellMap.clone();
      map.repeat.set(each / 8, WING.wide / 8);
      map.needsUpdate = true;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(each, WING.wide), new THREE.MeshStandardMaterial({ map, roughness: 0.32, metalness: 0.65, emissive: '#0A1430', emissiveIntensity: 0.6, side: THREE.DoubleSide, fog: false }));
      panel.position.copy(HUB).add(new THREE.Vector3(s * (x0 + each / 2), 0, 0));
      panel.rotation.x = -0.35;
      g.add(panel);
    }
    blink(HUB.clone().add(new THREE.Vector3(s * (WING.to + 2), 0, 0)), s < 0 ? '#FF3B30' : '#3BFF6A', 1.2, s < 0 ? 0 : 0.6, 0.5);
    blink(HUB.clone().add(new THREE.Vector3(s * (WING.to + 2), 3, 0)), '#FFFFFF', 2.6, 1.1, 0.06);
  }

  // The docking arms: a truss climbing from each flank of the hall to a dock, with lit windows,
  // a docking collar facing out and a strobe on its nose.
  for (const arm of ARMS) {
    truss(g, arm.root, arm.tip, 5, 9, frame);
    const out = arm.tip.clone().sub(arm.root).normalize();
    const dock0 = arm.tip.clone().addScaledVector(out, -6);
    const dock1 = arm.tip.clone().addScaledVector(out, 34);
    can(g, dock0, dock1, 9, skin(41 + arm.side, 3, [1, 1]), 28);
    can(g, dock1, dock1.clone().addScaledVector(out, 3), 6, dark, 24);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.5, 8, 32), new THREE.MeshBasicMaterial({ color: '#7CCBFF', fog: false, toneMapped: false }));
    collar.position.copy(dock1).addScaledVector(out, 3.1);
    collar.lookAt(collar.position.clone().add(out));
    g.add(collar);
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
  const nav = new THREE.Points(navGeometry, new THREE.PointsMaterial({ map: softDot(), size: 9, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  nav.frustumCulled = false;
  g.add(nav);
  const rimGeometry = new THREE.BufferGeometry().setFromPoints(rim);
  const rimLights = new THREE.Points(rimGeometry, new THREE.PointsMaterial({ map: softDot(), color: '#FFB627', size: 6, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  wheel.add(rimLights);

  // Shuttles on their rounds: small hulls with lit engines and a strobe, each on a closed loop
  // that keeps clear of the hall and of the mouth.
  const loops = [
    [[-300, 74, CZ + 104], [-250, 130, 120], [-90, 150, HUB.z - 40], [-40, 120, HUB.z - 20], [-160, 100, 160], [-320, 64, CZ + 60]],
    [[300, 74, CZ + 104], [260, 150, 150], [60, 160, HUB.z - 60], [40, 124, HUB.z - 24], [180, 104, 130], [320, 64, CZ + 60]],
    [[0, 140, TOWER.z + 30], [-180, 210, 520], [-700, 320, 1400], [-200, 260, 900], [60, 170, 300]],
    [[-40, 90, HUB.z + 230], [-260, 40, HUB.z + 120], [-260, 200, HUB.z - 60], [40, 260, HUB.z + 40], [260, 140, HUB.z + 200]],
    [[340, 90, CZ + 40], [600, 160, -200], [900, 300, -500], [620, 220, 80], [400, 120, 120]],
  ].map((points, i) => ({ curve: new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, 'centripetal'), period: 95 + i * 23, phase: i * 0.37 }));
  const shell = std('#D4D8DE', { rough: 0.4, metal: 0.6 });
  shell.fog = false;
  const engine = new THREE.MeshBasicMaterial({ color: '#8FD6FF', fog: false, toneMapped: false });
  const shuttles = loops.map((loop, i) => {
    const craft = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 11), shell);
    craft.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4, 4), shell);
    nose.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    nose.position.z = 7.4;
    craft.add(nose);
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 12), engine);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(s * 1.3, 0, -5.8);
      craft.add(pod);
    }
    const plume = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -6.5)]), new THREE.PointsMaterial({ map: softDot(), color: '#9CDCFF', size: 14, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    plume.frustumCulled = false;
    craft.add(plume);
    const strobe = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.6, 0)]), new THREE.PointsMaterial({ map: softDot(), color: '#FFFFFF', size: 10, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    strobe.frustumCulled = false;
    craft.add(strobe);
    craft.name = `shuttle ${i}`;
    craft.userData.keep = true;                     // it flies: left out of leanStation's merge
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
    for (const { craft, strobe, loop } of shuttles) {
      const t = ((seconds / loop.period + loop.phase) % 1 + 1) % 1;
      loop.curve.getPointAt(t, craft.position);
      loop.curve.getPointAt((t + 0.002) % 1, ahead);
      craft.lookAt(ahead);
      strobe.visible = ((seconds + loop.phase * 3) % 1.4) < 0.1;
    }
  }
  tick(Date.now() / 1000);
  if (lean) leanStation(g);
  return { tick, group: g };
}

// The station's fixed frame (its tower, spine, arms and their trusses, hundreds of beams) merged
// into one mesh per material (baykit.js merge), leaving the turning wheel and the shuttles as they
// are: the same triangles in a handful of draws instead of hundreds. A mesh alone in its material
// gains nothing by it and is left too, as it was drawn.
export function leanStation(group) {
  const users = new Map();
  group.traverse((o) => { if (o.isMesh) users.set(o.material, (users.get(o.material) ?? 0) + 1); });
  group.traverse((o) => { if (o.isMesh && users.get(o.material) === 1) o.userData.keep = true; });
  return merge(group);
}
