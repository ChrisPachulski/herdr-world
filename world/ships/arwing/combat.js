// The cockpit's training range. The trigger still lives on the stick; its press feeds the
// range whether it is open or not. Targets and ordnance use the room's +z-forward coordinates.
import { THREE, basic, std, box, canvasTex, sign } from '../../../storyboard/rig.js';
import { HELM, FIGHTER_MUZZLE, WALKER_MUZZLE, WALKER_RISE, WALKER_CYCLE } from './plan.js';
import { PAL, BOLTS, batch, motion, LASERS } from './kit.js';
import { airframe, pose } from './hull.js';
import { NOVA, paintCombat, sightAt } from './hud.js';

const FORWARD = new THREE.Vector3(0, 0, 1);
const AXIS = new THREE.Vector3(...HELM.look).sub(new THREE.Vector3(...HELM.eye)).normalize();
const TOWARD_SEAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const LOCK = { angle: 0.12, settle: 0.23 };
const WALK = { speed: 2.8, step: 3 * WALKER_CYCLE, reach: 15 * WALKER_CYCLE };
const SPEED = 126;
const REACH = 105;
const NOVA_TIME = 0.34;
const NOVA_RADIUS = 13.5;
const NOVA_SWELL = 0.86;
const TARGET_RETURN = 4.6;
const TARGET_REACTION = 0.64;
const clamp = (x) => Math.min(1, Math.max(0, x));
const roomRise = (own) => own.range === 'walker' ? 0 : WALKER_RISE;
const angle = (ahead, ray) => Math.acos(Math.min(1, Math.max(-1, ahead.dot(ray))));
const v3 = (at) => new THREE.Vector3(...at);
const rooms = new WeakMap();

export function trainingState(scene) {
  return rooms.get(scene);
}

function group(parent, name) {
  const made = new THREE.Group();
  made.name = name;
  parent.add(made);
  return made;
}

function mesh(parent, geometry, material, at, name = '') {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(...at);
  made.name = name;
  parent.add(made);
  return made;
}

// A course of recessed steel bays, with blue-white ceiling runs and a green service throat.
// The relay column beside the middle lane gives the side target real cover.
function corridor(parent) {
  const set = group(parent, 'arwing-walker-course');
  const skin = batch();
  const steel = std('#536477', { rough: 0.72, metal: 0.16 });
  const ribs = std('#8AA2AC', { rough: 0.55, metal: 0.25 });
  const dark = std('#222D41', { rough: 0.82 });
  const trim = std('#8C4B38', { rough: 0.66 });
  const cyan = basic('#44DEFF');
  const lime = basic('#90FF70');
  const add = (mat, w, h, d, x, y, z) => skin.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  add(dark, 20, 0.35, 108, 0, -0.175, 32);
  add(steel, 20, 0.4, 88, 0, 10.0, 42);
  for (const side of [-1, 1]) {
    add(steel, 0.65, 11, 88, side * 9.6, 4.3, 42);
    add(trim, 0.17, 0.04, 82, side * 5.8, 0.01, 42);
    add(ribs, 0.20, 0.07, 82, side * 6.15, 0.02, 42);
  }
  for (const [i, z] of [8, 23, 39, 58, 76].entries()) {
    const light = i > 2 ? lime : cyan;
    add(ribs, 10.6, 0.55, 0.75, 0, 9.2, z);
    add(light, 4.7, 0.08, 0.19, 0, 8.9, z - 0.34);
    for (const side of [-1, 1]) {
      skin.bar([side * 5.3, 9.2, z], [side * 8.65, 6.85, z], 0.55, 0.8, ribs, 0.15);
      skin.bar([side * 8.65, 6.85, z], [side * 8.65, 0.1, z], 0.55, 0.8, ribs, 0.15);
      skin.bar([side * 8.65, 0.95, z], [side * 7.25, 0.03, z], 0.55, 0.8, ribs, 0.15);
      add(light, 0.12, 1.6, 0.18, side * 8.35, 4.9, z - 0.33);
      add(dark, 0.18, 3.7, 6.0, side * 9.21, 3.3, z + 3.4);
      add(steel, 0.21, 2.9, 5.0, side * 9.08, 3.3, z + 3.4);
    }
  }
  add(dark, 20, 11, 0.7, 0, 4.3, 86);
  add(dark, 1.48, 6.6, 1.8, -4.46, 1.9, 28);
  add(ribs, 1.1, 5.8, 0.13, -4.46, 1.8, 27.03);
  add(cyan, 0.12, 2.0, 0.1, -4.46, 2.1, 26.93);
  skin.done(set, false);
  return {
    set,
    walls: [
      new THREE.Box3(v3([-5.2, -1.4, 27.0]), v3([-3.72, 5.2, 28.9])),
      new THREE.Box3(v3([-10, -1.5, 85.6]), v3([10, 10, 86.4])),
      new THREE.Box3(v3([-10, -1.5, 0]), v3([-9.1, 10, 86])),
      new THREE.Box3(v3([9.1, -1.5, 0]), v3([10, 10, 86])),
    ],
  };
}

// An orbital array with open trusses, white hull facets and amber docking guide lights.
function array(parent) {
  const set = group(parent, 'arwing-orbital-array');
  const ring = batch();
  const hull = std('#92A4B9', { rough: 0.55, metal: 0.24 });
  const frame = std('#3C4A63', { rough: 0.72, metal: 0.17 });
  const lamps = basic('#FFD28B');
  for (let i = 0; i < 8; i += 1) {
    const a = i * Math.PI / 9 - 1.15;
    const b = a + Math.PI / 9;
    const p = (r, turn, z) => [9 + r * Math.cos(turn), -26 + r * Math.sin(turn), z];
    // Turn the segment into view on a shallow arc above the range.
    const at = (r, turn, z) => {
      const [x, y, depth] = p(r, turn + Math.PI / 2, z);
      return [x, y, depth - 0.22 * x];
    };
    ring.bar(at(42, a, 104), at(42, b, 104), 4.4, 4.8, hull, 0.08);
    ring.bar(at(38, a, 103), at(38, b, 103), 1.8, 1.1, frame, 0.08);
    ring.bar(at(38, a, 103), at(42, b, 104), 0.72, 0.68, frame);
    ring.bar(at(41, a, 101.2), at(41, a + 0.14, 101.2), 0.18, 0.16, lamps);
  }
  ring.done(set, false);
  return { set, walls: [] };
}

function sky() {
  return canvasTex(768, 432, (pen, w, h) => {
    pen.fillStyle = '#030610';
    pen.fillRect(0, 0, w, h);
    for (const [x, y, r, hue] of [[0.1, 0.56, 0.66, '#82407F'], [0.39, 0.62, 0.47, '#391A62'], [0.70, 0.23, 0.43, '#163451']]) {
      const haze = pen.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * h);
      haze.addColorStop(0, hue);
      haze.addColorStop(1, 'rgba(8,12,24,0)');
      pen.fillStyle = haze;
      pen.fillRect(0, 0, w, h);
    }
    for (let n = 0; n < 180; n += 1) {
      pen.fillStyle = ['#91ACD1', '#D6D9EC', '#6D769C'][n % 3];
      const size = n % 23 === 0 ? 1.7 : 0.85;
      pen.fillRect(((n * 61 + n * n * 13) % 761) / 761 * w, ((n * 107 + n * n * 7) % 431) / 431 * h, size, size);
    }
  });
}

function drone(parent, id, at, friend = false) {
  const set = group(parent, `arwing-range-${id}`);
  set.position.set(...at);
  const rim = std(friend ? '#C9DCED' : '#BB5C37', { rough: 0.62, metal: 0.25, emissive: '#FFB467', ei: 0 });
  const dark = std(friend ? PAL.blade : '#6C3431', { rough: 0.63, metal: 0.1, emissive: '#D4632D', ei: 0 });
  const lens = basic(friend ? '#90D8FF' : '#FFA279');
  const shell = mesh(set, new THREE.IcosahedronGeometry(1, 0), rim, [0, 0, 0]);
  shell.scale.set(...(friend ? [0.40, 0.37, 1.78] : [0.94, 0.69, 1.22]));
  for (const side of [-1, 1]) {
    const plate = mesh(set, new THREE.TetrahedronGeometry(1), dark, [side * 0.94, 0.05, 0.12]);
    if (friend) {
      plate.position.x = side * 0.54;
      plate.scale.set(0.6, 0.83, 1.85);
      const wing = mesh(set, new THREE.TetrahedronGeometry(1), rim, [side * 1.18, -0.05, -0.19]);
      wing.scale.set(1.56, 0.16, 0.92);
      wing.rotation.y = side * 0.33;
    } else {
      plate.scale.set(1.3, 0.53, 1.1);
      plate.rotation.set(0, side * 0.65, side * 0.24);
    }
  }
  const aft = friend ? -1.12 : -0.69;
  const rear = mesh(set, new THREE.CylinderGeometry(0.42, 0.46, 0.34, 6), dark, [0, 0, aft]);
  rear.rotation.x = Math.PI / 2;
  const centre = mesh(set, new THREE.CircleGeometry(0.28, 6), lens, [0, 0, aft - 0.18]);
  centre.rotation.y = Math.PI;
  return { set, at: set.position, home: at, radius: 1.32, backAt: -Infinity, reaction: null, hp: 1, id, skin: [rim, dark] };
}

function trail(parent, texture) {
  const set = group(parent, 'arwing-laser-track');
  const material = new THREE.MeshBasicMaterial({
    map: texture, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    toneMapped: false, fog: false, side: THREE.DoubleSide,
  });
  const shape = new THREE.PlaneGeometry(0.9, 1);
  shape.rotateX(Math.PI / 2);
  const first = mesh(set, shape, material, [0, 0, 0]);
  first.renderOrder = 10;
  const cross = mesh(set, shape, material, [0, 0, 0]);
  cross.rotation.z = Math.PI / 2;
  cross.renderOrder = 10;
  set.visible = false;
  const muzzle = flare(parent, texture, '#FFFFFF', 'arwing-muzzle-flash');
  return { set, material, muzzle, from: new THREE.Vector3(), direction: new THREE.Vector3(), done: false };
}

function lightTexture(bloom = false, hue = '#FFFFFF') {
  return canvasTex(96, 96, (pen, w, h) => {
    pen.save();
    pen.translate(w / 2, h / 2);
    if (!bloom) pen.scale(0.62, 1);
    const gradient = pen.createRadialGradient(0, 0, 0, 0, 0, h / 2);
    gradient.addColorStop(0, '#FFFFFF');
    gradient.addColorStop(bloom ? 0.14 : 0.17, '#FFFFFF');
    gradient.addColorStop(0.36, bloom ? '#FFA54E' : `${hue}D1`);
    gradient.addColorStop(0.70, bloom ? 'rgba(255,83,20,0.32)' : `${hue}33`);
    gradient.addColorStop(1, 'rgba(255,100,20,0)');
    pen.fillStyle = gradient;
    pen.fillRect(-w, -h / 2, w * 2, h);
    pen.restore();
  });
}

function flare(parent, texture, color, name) {
  const material = new THREE.MeshBasicMaterial({ map: texture, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const made = mesh(parent, new THREE.PlaneGeometry(2, 2), material, [0, 0, 0], name);
  made.visible = false;
  return made;
}

function shockFront() {
  return canvasTex(256, 256, (pen, w) => {
    const r = w / 2;
    const radius = (a) => r * (0.77 + 0.059 * Math.sin(a * 5 + 1.2) + 0.045 * Math.sin(a * 9) + 0.030 * Math.cos(a * 17));
    for (let i = 0; i < 80; i += 1) {
      const a = i * 2 * Math.PI / 80;
      const ripple = radius(a);
      const size = r * (0.065 + 0.074 * Math.sin(a * 5 - 0.8) ** 2);
      const x = r + ripple * Math.cos(a);
      const y = r + ripple * Math.sin(a);
      const burst = pen.createRadialGradient(x, y, 0, x, y, size);
      burst.addColorStop(0, `rgba(255,191,97,${0.16 + 0.49 * Math.sin(a * 3 - 0.8) ** 2})`);
      burst.addColorStop(0.43, 'rgba(255,98,29,0.18)');
      burst.addColorStop(1, 'rgba(255,61,12,0)');
      pen.fillStyle = burst;
      pen.fillRect(x - size, y - size, size * 2, size * 2);
    }
    for (const [a, reach, sweep] of [[0.21, 0.43, 0.20], [1.18, 0.52, -0.29], [2.52, 0.36, 0.17], [3.26, 0.58, 0.31], [4.61, 0.42, -0.23], [5.57, 0.34, 0.22]]) {
      const [x, y] = [r + radius(a) * Math.cos(a), r + radius(a) * Math.sin(a)];
      const [sx, sy] = [r + r * reach * Math.cos(a + sweep), r + r * reach * Math.sin(a + sweep)];
      const filament = pen.createLinearGradient(sx, sy, x, y);
      filament.addColorStop(0, 'rgba(255,92,31,0)');
      filament.addColorStop(0.72, 'rgba(255,142,51,0.38)');
      filament.addColorStop(1, 'rgba(255,219,127,0.69)');
      pen.strokeStyle = filament;
      pen.lineWidth = 2.8;
      pen.beginPath();
      pen.moveTo(sx, sy);
      pen.quadraticCurveTo(x + r * sweep * Math.sin(a), y - r * sweep * Math.cos(a), x, y);
      pen.stroke();
    }
  });
}

function footShadows(set, feet) {
  const texture = canvasTex(48, 48, (pen, w, h) => {
    const x = w / 2;
    const y = h / 2;
    const fade = pen.createRadialGradient(x, y, 0, x, y, x);
    fade.addColorStop(0, 'rgba(5,9,15,1)');
    fade.addColorStop(0.52, 'rgba(5,9,15,0.68)');
    fade.addColorStop(1, 'rgba(5,9,15,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  return feet.map(({ foot }) => {
    const shadow = mesh(set, new THREE.PlaneGeometry(1.36, 2.0), new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, toneMapped: false,
    }), [0, 0.008, 0], 'arwing-foot-shadow');
    shadow.rotation.x = -Math.PI / 2;
    shadow.geometry.addEventListener('dispose', () => texture.dispose());
    return { shadow, foot };
  });
}

function switchPlate(parent, name, label, at, guarded) {
  const set = group(parent, `${name}-housing`);
  set.position.set(...at);
  box(set, 0.11, 0.024, 0.105, std('#283443', { rough: 0.55 }), 0, 0, 0, false);
  const labelFace = sign(set, 0.105, 0.032, (pen, w, h) => {
    pen.fillStyle = '#1C2935';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#DCEBF4';
    pen.font = `700 ${Math.round(h * 0.49)}px sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(label, w / 2, h / 2);
  }, { y: 0.013, z: 0.029, rx: -Math.PI / 2, ppm: 1100, fog: false });
  labelFace.name = `${name}-legend`;
  const lamp = box(set, 0.035, 0.012, 0.021, basic('#546A77'), 0, 0.020, -0.014, false);
  const guard = group(set, '');
  guard.position.set(0, 0.018, -0.032);
  if (guarded) {
    const painted = std('#A94733', { rough: 0.46, metal: 0.08 });
    const edge = std('#DB8A52', { rough: 0.56 });
    box(guard, 0.055, 0.022, 0.033, painted, 0, 0.009, 0.015, false);
    box(guard, 0.063, 0.012, 0.007, edge, 0, 0.021, 0.028, false);
  }
  const pick = mesh(set, new THREE.BoxGeometry(0.11, 0.057, 0.105), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.023, 0], name);
  pick.visible = false;
  return { pick, lamp, guard };
}

function rangeView(room, own, windows) {
  const rangeScene = new THREE.Scene();
  const nebula = sky();
  const buffer = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const size = new THREE.Vector2();
  const fog = new THREE.FogExp2('#101B29', 0.013);
  const corridorSky = new THREE.Color('#101B29');
  rangeScene.add(new THREE.HemisphereLight('#C5DFFF', '#617586', 1.65));
  const key = new THREE.DirectionalLight('#FFDBBE', 1.9);
  key.position.set(4, 14, -8);
  rangeScene.add(key);
  rangeScene.add(own.walker.set);

  const before = room.onBeforeRender;
  room.onBeforeRender = function (renderer, scene, camera, ...args) {
    before.call(this, renderer, scene, camera, ...args);
    if (!own.seated || camera.position.distanceToSquared(own.seat) > 0.64) return;
    own.camera = camera;
    if (!own.range || !windows.some((pane) => pane.visible && pane.material.uniforms?.map)) return;
    renderer.getDrawingBufferSize(size);
    const scale = Math.min(1, 960 / size.x);
    const w = Math.max(4, Math.round(size.x * scale));
    const h = Math.max(4, Math.round(size.y * scale));
    if (w !== buffer.width || h !== buffer.height) buffer.setSize(w, h);
    const restore = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    rangeScene.background = own.range === 'walker' ? corridorSky : nebula;
    rangeScene.fog = own.range === 'walker' ? fog : null;
    rangeScene.add(own.arena);
    own.arena.visible = true;
    own.walker.set.visible = own.range === 'walker';
    own.walker.parts.canopy.visible = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(buffer);
      renderer.state.buffers.depth.setMask(true);
      renderer.clear();
      renderer.render(rangeScene, courseCamera(own, camera));
    } finally {
      renderer.setRenderTarget(restore);
      renderer.shadowMap.autoUpdate = shadows;
      own.arena.visible = false;
      own.zone.add(own.arena);
      own.walker.parts.canopy.visible = true;
    }
  };
  for (const pane of windows) {
    const beforePane = pane.onBeforeRender;
    const afterPane = pane.onAfterRender;
    let saved;
    pane.onBeforeRender = function (renderer, scene, camera, geometry, material, ...args) {
      beforePane.call(this, renderer, scene, camera, geometry, material, ...args);
      if (!own.range || camera !== own.camera || !material.uniforms?.map) return;
      saved = material.uniforms.map.value;
      material.uniforms.map.value = buffer.texture;
      material.uniformsNeedUpdate = true;
    };
    pane.onAfterRender = function (renderer, scene, camera, geometry, material, ...args) {
      if (saved !== undefined) {
        material.uniforms.map.value = saved;
        material.uniformsNeedUpdate = true;
        saved = undefined;
      }
      afterPane.call(this, renderer, scene, camera, geometry, material, ...args);
    };
  }
  // Cabin disposal already walks every room mesh and releases its geometry.
  own.ring.geometry.addEventListener('dispose', () => {
    buffer.dispose();
    nebula.dispose();
    const materials = new Set();
    own.walker.set.traverse((object) => {
      if (object.isMesh) object.geometry.dispose();
      if (object.material) materials.add(object.material);
    });
    for (const material of materials) material.dispose();
  });
}

// The stick's trigger stays pointable. In the range the same control can also be worked by
// clicking the sightline, so a mouse-captured pilot does not have to look down to fire.
function aimTrigger(trigger, own) {
  if (!trigger) return;
  const physicalPick = trigger.raycast;
  trigger.raycast = (picker, hits) => {
    physicalPick.call(trigger, picker, hits);
    if (!own.range || !own.seated) return;
    const { direction, origin } = picker.ray;
    const across = direction.x / direction.z;
    const up = direction.y / direction.z;
    if (origin.distanceToSquared(own.seat) > 0.64 || direction.z <= 0 || Math.abs(across) > 0.34 || up < -0.16 || up > 0.24) return;
    const distance = 2.8;
    if (distance < picker.near || distance > picker.far) return;
    hits.push({ distance, point: picker.ray.at(distance, new THREE.Vector3()), object: trigger });
  };
}

export function build({ scene, zones, parts, mats }) {
  const zone = zones.cockpit;
  const arena = group(zone, 'arwing-training-range');
  arena.visible = false;
  const course = corridor(arena);
  const station = array(arena);
  const targets = [
    drone(arena, 'relay', [0.08, 2.78, 29]),
    drone(arena, 'sentry', [0.16, 2.65, 49]),
    drone(arena, 'runner', [-6.5, 2.1, 45]),
  ];
  const wings = [drone(arena, 'A', [7.5, 4.6, 39], true), drone(arena, 'B', [-7.6, 5.2, 52], true)];
  const effects = group(zone, 'arwing-ordnance');
  effects.position.y = WALKER_RISE;
  const blueTrail = lightTexture(false, BOLTS.blue);
  blueTrail.name = 'arwing-blue-trail';
  const greenTrail = lightTexture(false, BOLTS.green);
  greenTrail.name = 'arwing-green-trail';
  const bloom = lightTexture(true);
  const volleys = Array.from({ length: 5 }, () => ({ at: -Infinity, tracks: [trail(effects, blueTrail), trail(effects, blueTrail)] }));
  const ordnance = Array.from({ length: NOVA }, () => ({
    at: -Infinity, from: new THREE.Vector3(), to: new THREE.Vector3(), lit: false,
    flare: flare(effects, bloom, '#FFD19A', 'arwing-nova'),
  }));
  const impacts = Array.from({ length: targets.length }, () => ({
    at: -Infinity,
    flare: flare(effects, bloom, '#FFEAAB', 'arwing-impact'),
  }));
  const shock = shockFront();
  const ring = flare(effects, shock, '#FFFFFF', 'arwing-nova-front');
  const pulse = flare(effects, lightTexture(), '#FF5535', 'arwing-incoming-pulse');
  const cockpit = parts.cockpit;
  const rangeSwitch = switchPlate(cockpit?.body ?? zone, 'arwing-range-switch', 'RANGE', [-0.549, 2.565, 0.39], false);
  const bombSwitch = switchPlate(cockpit?.body ?? zone, 'arwing-bomb-switch', 'NOVA', [-0.433, 2.565, 0.39], true);
  const advanceSwitch = switchPlate(cockpit?.body ?? zone, 'arwing-advance-switch', 'WALK', [0.433, 2.565, 0.39], false);
  const laserSwitch = switchPlate(cockpit?.body ?? zone, 'arwing-laser-switch', 'BEAM', [0.550, 2.565, 0.39], false);
  const hud = cockpit?.hud;
  if (hud) hud.combat = {};
  // Older cockpit fittings still animate their original pair. The combat piece now draws the
  // ordnance, so retain those fittings for callers and keep them out of the picture.
  if (cockpit?.bolts?.length) {
    const stowed = group(zone, 'arwing-stowed-lasers');
    stowed.visible = false;
    stowed.add(...cockpit.bolts);
  }
  const own = {
    zone, arena, course, station, targets, wings, effects, volleys, blueTrail, greenTrail, ordnance, impacts, ring, pulse,
    rangeSwitch, bombSwitch, advanceSwitch, laserSwitch, hud,
    seat: v3(HELM.eye), eye: v3(HELM.eye), aim: AXIS.clone(), camera: null, seated: false, phase: null, t: 0,
    incoming: { at: -Infinity, from: new THREE.Vector3(), to: new THREE.Vector3(), wing: null },
    lock: { status: 'idle', target: null, since: 0 }, range: null, started: 0, next: Infinity,
    novaAim: AXIS.clone(), novaTarget: null,
    courseCamera: new THREE.PerspectiveCamera(),
    walk: { distance: 0, goal: 0, stride: 0 },
    pressed: { range: 0, bomb: 0, advance: 0, laser: 0 }, armed: false, green: false,
    shots: motion.shots, hits: 0, nova: NOVA, shield: 1,
    firedAt: -Infinity, hitAt: -Infinity, hurtAt: -Infinity, radio: null,
  };
  rooms.set(scene, own);
  ring.geometry.addEventListener('dispose', () => {
    blueTrail.dispose();
    greenTrail.dispose();
    shock.dispose();
  });
  if (cockpit) {
    const set = new THREE.Group();
    set.name = 'arwing-course-walker';
    const paint = Object.fromEntries(Object.entries(mats).map(([key, material]) => [key, material.clone()]));
    const built = airframe(set, paint, { articulated: true, detail: false });
    own.walker = { set, parts: built, shadows: footShadows(set, built.walker.legs) };
    const windows = [];
    zone.traverse((item) => { if (item.userData.outside === 'window') windows.push(item); });
    rangeView(scene, own, windows);
    aimTrigger(zone.getObjectByName('arwing-trigger'), own);
  }
  return own;
}

function details(own, message, wing = null) {
  own.radio = { message, wing, until: own.t + 2.7 };
}

function setRange(own, mode) {
  own.range = mode;
  own.started = own.t;
  Object.assign(own.walk, { distance: 0, goal: 0, stride: 0 });
  own.next = mode ? own.t + 4.5 : Infinity;
  own.hits = 0;
  own.nova = NOVA;
  own.shield = 1;
  own.armed = false;
  own.radio = null;
  own.firedAt = own.hitAt = own.hurtAt = -Infinity;
  own.lock.target = null;
  own.lock.status = 'idle';
  own.novaAim.copy(AXIS);
  own.novaTarget = null;
  own.incoming.at = -Infinity;
  for (const target of own.targets) {
    target.backAt = -Infinity;
    target.reaction = null;
  }
  for (const wing of own.wings) wing.hp = 1;
  for (const { skin } of [...own.targets, ...own.wings]) {
    for (const mat of skin) mat.emissiveIntensity = 0;
  }
  for (const volley of own.volleys) {
    volley.at = -Infinity;
    for (const track of volley.tracks) track.set.visible = track.muzzle.visible = false;
  }
  for (const bomb of own.ordnance) {
    bomb.at = -Infinity;
    bomb.flare.visible = false;
  }
  for (const impact of own.impacts) {
    impact.at = -Infinity;
    impact.flare.visible = false;
  }
  own.pulse.visible = own.ring.visible = false;
  own.effects.position.y = mode ? 0 : WALKER_RISE;
  if (mode) {
    own.arena.add(own.effects);
    details(own, mode === 'walker' ? 'Course live. Track the relay.' : 'Orbital range clear.', mode === 'fighter' ? own.wings[0] : null);
  } else own.zone.add(own.effects);
}

function pressOnce(own, key, state) {
  const count = state?.count ?? 1;
  if (!own || count <= own.pressed[key]) return false;
  own.pressed[key] = count;
  return own.seated;
}

export const controls = [
  {
    id: 'arwing-range',
    part: 'arwing-range-switch',
    kind: 'switch',
    label: 'Training range',
    tip: (own) => own?.range ? 'End training range' : 'Open training range',
    move(p, own, state) {
      if (!pressOnce(own, 'range', state)) return;
      if (own.range) setRange(own, null);
      else if (own.phase === 'orbit' || own.phase === 'docked') setRange(own, own.phase === 'orbit' ? 'fighter' : 'walker');
    },
  },
  {
    id: 'arwing-advance',
    part: 'arwing-advance-switch',
    kind: 'button',
    label: 'Walk forward',
    tip: (own) => own?.walk.goal >= WALK.reach ? 'End of Walker lane' : 'Walk forward',
    move(p, own, state) {
      if (!pressOnce(own, 'advance', state) || own.range !== 'walker') return;
      own.walk.goal = Math.min(WALK.reach, own.walk.goal + WALK.step);
    },
  },
  {
    id: 'arwing-laser-mode',
    part: 'arwing-laser-switch',
    kind: 'switch',
    label: 'Select fighter laser color',
    tip: (own) => own?.green ? 'Select blue twin lasers' : 'Select green twin lasers',
    move(p, own, state) {
      if (!pressOnce(own, 'laser', state) || own.range === 'walker') return;
      own.green = !own.green;
    },
  },
  {
    id: 'arwing-bomb',
    part: 'arwing-bomb-switch',
    kind: 'switch',
    label: 'Guarded nova release',
    tip: (own) => {
      if (!own?.range) return 'Nova release: open the training range';
      if (!own.nova) return 'Nova magazine empty';
      return own.armed ? `Release nova (${own.nova})` : `Lift nova guard (${own.nova})`;
    },
    move(p, own, state) {
      if (!pressOnce(own, 'bomb', state) || !own.range || !own.nova) return;
      own.armed = !own.armed;
      if (own.armed) {
        details(own, 'Nova armed.');
        return;
      }
      const bomb = own.ordnance[NOVA - own.nova];
      own.nova -= 1;
      bomb.at = own.t;
      bomb.lit = false;
      bomb.from.copy(own.eye).addScaledVector(own.novaAim, 5);
      if (own.novaTarget && activeTarget(own, own.novaTarget)) bomb.to.copy(own.novaTarget.at);
      else bomb.to.copy(own.eye).addScaledVector(own.novaAim, 46);
      const stop = obstruction(own, bomb.from, bomb.to);
      if (stop < bomb.from.distanceTo(bomb.to)) bomb.to.sub(bomb.from).setLength(Math.max(1, stop - 0.3)).add(bomb.from);
      details(own, 'Nova away.');
    },
  },
];

const ray = new THREE.Ray();
const end = new THREE.Vector3();
const scratch = new THREE.Vector3();
const sphere = new THREE.Sphere();

function obstruction(own, a, b) {
  if (own.range !== 'walker') return Infinity;
  ray.origin.copy(a);
  ray.direction.subVectors(b, a).normalize();
  return own.course.walls.reduce((near, wall) => {
    const contact = ray.intersectBox(wall, scratch);
    return contact ? Math.min(near, contact.distanceTo(a)) : near;
  }, Infinity);
}

function activeTarget(own, target) {
  return own.t >= target.backAt;
}

function visible(own, target) {
  return activeTarget(own, target) && obstruction(own, own.eye, target.at) >= own.eye.distanceTo(target.at) - target.radius;
}

function courseCamera(own, camera) {
  const view = own.courseCamera;
  view.copy(camera, false);
  view.position.y -= roomRise(own);
  view.position.z += own.walk.distance;
  view.updateMatrixWorld(true);
  return view;
}

function findLock(own) {
  const { lock, t } = own;
  const camera = own.camera && courseCamera(own, own.camera);
  let target = null;
  let best = Infinity;
  if (own.range) for (const candidate of own.targets) {
    if (!visible(own, candidate)) continue;
    const bearing = scratch.subVectors(candidate.at, own.eye);
    const depth = bearing.length();
    if (depth > REACH) continue;
    const off = angle(own.aim, bearing.normalize());
    if (off > LOCK.angle) continue;
    if (camera) {
      scratch.copy(candidate.at).project(camera);
      if (Math.abs(scratch.x) > 0.96 || Math.abs(scratch.y) > 0.94 || Math.abs(scratch.z) > 1) continue;
    }
    const rank = Math.max(0, off - 0.018) + depth * 0.00032;
    if (rank < best) {
      best = rank;
      target = candidate;
    }
  }
  if (target !== lock.target) {
    lock.target = target;
    lock.since = t;
  }
  lock.status = !target ? 'idle' : t - lock.since >= LOCK.settle ? 'locked' : 'acquiring';
}

function paintTrail(track, distance, length) {
  track.set.position.copy(track.from).addScaledVector(track.direction, distance - length / 2);
  track.set.quaternion.setFromUnitVectors(FORWARD, track.direction);
  track.set.scale.z = length;
  track.set.visible = length > 0.15;
}

function fire(own, at) {
  const volley = own.volleys.reduce((oldest, entry) => entry.at < oldest.at ? entry : oldest);
  const walking = own.range === 'walker';
  const locked = own.lock.status === 'locked' ? own.lock.target : null;
  const [flank, height, nose] = FIGHTER_MUZZLE;
  volley.at = at;
  volley.last = 0;
  own.firedAt = at;
  for (const [i, track] of volley.tracks.entries()) {
    const side = i ? 1 : -1;
    track.set.visible = track.muzzle.visible = false;
    track.done = walking && i > 0;
    if (walking) {
      track.from.set(...WALKER_MUZZLE);
      track.from.y += WALKER_RISE;
    }
    else track.from.set(side * flank, height, nose);
    track.from.z += own.walk.distance;
    if (locked) {
      track.direction.copy(locked.at);
      track.direction.x += walking ? 0 : side * 0.80;
      track.direction.sub(track.from).normalize();
    } else {
      end.copy(own.eye).addScaledVector(own.aim, 44);
      if (!walking) end.x += side * flank;
      track.direction.subVectors(end, track.from).normalize();
    }
    track.material.map = walking || own.green ? own.greenTrail : own.blueTrail;
    track.muzzle.material.map = track.material.map;
    // The range uses real depth. Beyond it, the room's composite windows represent the exterior.
    track.material.depthTest = !!own.range;
    track.set.scale.set(walking ? 0.86 : 1, walking ? 0.86 : 1, 1);
  }
}

function breakTarget(own, target, at = target.at, source = own.eye) {
  if (!activeTarget(own, target)) return;
  const push = new THREE.Vector3().subVectors(target.at, source);
  const side = Math.abs(push.x) < 0.25 ? Math.sign(target.at.x || 1) : Math.sign(push.x);
  target.reaction = { at: target.at.clone(), side, yaw: target.set.rotation.y };
  target.backAt = own.t + TARGET_RETURN;
  own.hits += 1;
  own.hitAt = own.t;
  const impact = own.impacts[own.targets.indexOf(target)];
  impact.at = own.t;
  impact.flare.position.copy(at);
}

function flyShots(own) {
  for (const volley of own.volleys) {
    if (!Number.isFinite(volley.at)) continue;
    const age = Math.max(0, own.t - volley.at);
    const distance = Math.min(REACH, age * SPEED);
    for (const track of volley.tracks) {
      if (track.done) continue;
      end.copy(track.from).addScaledVector(track.direction, distance);
      let stop = obstruction(own, track.from, end);
      let hit = null;
      if (own.range) {
        ray.origin.copy(track.from).addScaledVector(track.direction, volley.last);
        ray.direction.copy(track.direction);
        for (const target of own.targets) {
          if (!activeTarget(own, target)) continue;
          sphere.set(target.at, target.radius);
          const contact = sphere.containsPoint(ray.origin) ? ray.origin : ray.intersectSphere(sphere, scratch);
          if (!contact) continue;
          const d = contact.distanceTo(track.from);
          if (d <= distance && d < stop) {
            stop = d;
            hit = target;
          }
        }
      }
      if (hit) breakTarget(own, hit, end.copy(track.from).addScaledVector(track.direction, stop));
      if (distance >= stop || distance >= REACH || (!own.range && own.t - volley.at >= LASERS.flight)) {
        track.done = true;
        track.set.visible = false;
      } else if (own.range || distance >= 6) paintTrail(track, distance, Math.min(distance, own.range === 'walker' ? 13 : 21));
      track.muzzle.visible = own.range === 'fighter' && !track.done && age < 0.14;
      if (track.muzzle.visible) showFlare(own, track.muzzle, track.from, 0.38 + age * 1.3, 1 - age / 0.14);
    }
    volley.last = distance;
    if (volley.tracks.every((track) => track.done)) volley.at = -Infinity;
  }
}

function detonate(own, bomb) {
  bomb.lit = true;
  for (const target of own.targets) {
    if (target.at.distanceTo(bomb.to) <= NOVA_RADIUS &&
        obstruction(own, bomb.to, target.at) >= bomb.to.distanceTo(target.at)) breakTarget(own, target, target.at, bomb.to);
  }
}

function showFlare(own, flare, at, scale, opacity) {
  flare.position.copy(at);
  flare.scale.setScalar(scale);
  flare.material.opacity = opacity;
  flare.quaternion.copy(own.camera?.quaternion ?? TOWARD_SEAT);
  flare.visible = true;
}

function flyBombs(own) {
  own.ring.visible = false;
  for (const bomb of own.ordnance) {
    const since = own.t - bomb.at;
    if (Number.isFinite(bomb.at) && since >= NOVA_TIME && !bomb.lit) detonate(own, bomb);
    bomb.flare.visible = since >= 0 && since < NOVA_TIME + NOVA_SWELL;
    if (!bomb.flare.visible) continue;
    if (since < NOVA_TIME) {
      showFlare(own, bomb.flare, end.copy(bomb.from).lerp(bomb.to, since / NOVA_TIME), 0.65, 1.0);
      continue;
    }
    const swell = clamp((since - NOVA_TIME) / NOVA_SWELL);
    showFlare(own, bomb.flare, bomb.to, 1.4 + 8.2 * Math.sqrt(swell), 1.02 * (1 - swell));
    showFlare(own, own.ring, bomb.to, 1.0 + NOVA_RADIUS * Math.sqrt(swell), 1.05 * (1 - swell));
  }
  for (const drone of [...own.targets, ...own.wings]) {
    let flash = 0;
    for (const bomb of own.ordnance) {
      if (!bomb.lit || !bomb.flare.visible) continue;
      const age = clamp((own.t - bomb.at - NOVA_TIME) / NOVA_SWELL);
      const falloff = clamp(1 - drone.at.distanceTo(bomb.to) / (NOVA_RADIUS * 1.5));
      flash = Math.max(flash, (1 - age) ** 2 * falloff * 1.85);
    }
    for (const mat of drone.skin) mat.emissiveIntensity = flash;
  }
}

function defend(own) {
  const { incoming, t } = own;
  const sentry = own.targets[1];
  own.pulse.visible = false;
  if (t >= own.next && activeTarget(own, sentry)) {
    const wing = own.range === 'fighter' && Math.floor((t - own.started) / 4) % 2 === 0 ? own.wings[0] : null;
    incoming.at = t;
    incoming.from.copy(sentry.at);
    incoming.wing = wing;
    incoming.to.copy(wing?.at ?? own.eye);
    own.next = t + 4.0;
    if (wing) details(own, 'Taking fire. Cover the relay.', wing);
  }
  const age = (t - incoming.at) / 0.92;
  if (age >= 0 && age < 1) {
    const at = end.copy(incoming.from).lerp(incoming.to, age);
    showFlare(own, own.pulse, at, 0.48 + age * 0.24, 1);
  } else if (Number.isFinite(incoming.at) && age >= 1) {
    incoming.at = -Infinity;
    if (incoming.wing) {
      incoming.wing.hp = Math.max(0, incoming.wing.hp - 0.24);
      details(own, 'Shield scored. Holding formation.', incoming.wing);
    } else if (Math.abs(motion.roll) < 0.2) {
      own.shield = Math.max(0, own.shield - 0.18);
      own.hurtAt = t;
      details(own, own.shield > 0 ? 'Shield hit.' : 'Shield depleted.');
    }
  }
}

function updateRange(own) {
  const walker = own.range === 'walker';
  own.course.set.visible = walker;
  own.station.set.visible = !walker;
  const time = own.t - own.started;
  for (const [i, target] of own.targets.entries()) {
    if (!activeTarget(own, target)) {
      const age = (own.t - target.backAt + TARGET_RETURN) / TARGET_REACTION;
      target.set.visible = age < 1;
      if (target.set.visible) {
        const { at, side, yaw } = target.reaction;
        target.at.set(at.x + side * 5.2 * age, at.y - 2.0 * age * age, at.z - 2.1 * age);
        target.set.rotation.set(-0.56 * age, yaw + 0.52 * side * age, -1.55 * side * age);
      }
      continue;
    }
    const sway = Math.sin(time * (0.5 + 0.2 * i));
    target.at.set(target.home[0] + sway * (i === 2 ? 2.8 : 0.34),
      target.home[1] + (walker ? WALKER_RISE : 0) + 0.23 * Math.sin(time * 0.58 + i), target.home[2]);
    target.set.rotation.set(0, sway * 0.24, Math.sin(time * 0.7 + i) * 0.10);
    target.set.visible = true;
  }
  for (const [i, wing] of own.wings.entries()) {
    wing.at.set(wing.home[0] + 0.76 * Math.sin(time * 0.51 + i), wing.home[1] + 0.28 * Math.sin(time * 0.75 + i), wing.home[2]);
    wing.set.rotation.z = 0.13 * Math.sin(time * 0.75 + i);
    wing.set.visible = !walker;
  }
  findLock(own);
  // Reaching down to the guarded switch leaves the launcher set to the last forward sightline.
  if (own.aim.z > 0.85 && own.aim.y > -0.2) {
    own.novaAim.copy(own.aim);
    own.novaTarget = own.lock.status === 'locked' ? own.lock.target : null;
  }
  defend(own);
}

function hudState(own) {
  scratch.copy(own.eye);
  scratch.z -= own.walk.distance;
  const rise = roomRise(own);
  scratch.y += rise;
  const marker = (target) => {
    end.copy(target.at);
    end.z -= own.walk.distance;
    end.y += rise;
    return sightAt(own.hud, scratch, end);
  };
  const t = own.t;
  const active = !!own.range;
  const locked = own.lock.target;
  const target = active && locked ? marker(locked) : null;
  const others = active ? own.targets.filter((item) => item !== locked && visible(own, item)).map(marker) : [];
  const enemies = others.filter((at) => at && (!target || Math.hypot(at[0] - target[0], at[1] - target[1]) > 0.075));
  return {
    aim: active ? sightAt(own.hud, scratch, end.copy(scratch).add(own.aim)) : null,
    target,
    lock: target ? own.lock.status : 'idle',
    enemy: enemies,
    wings: own.range === 'fighter' ? own.wings.map((wing) => ({ at: marker(wing), id: wing.id, hp: wing.hp })) : [],
    radio: active && own.radio && t < own.radio.until ? { id: own.radio.wing?.id, message: own.radio.message } : null,
    shield: own.shield,
    hits: own.hits,
    nova: own.nova,
    armed: own.armed,
    walker: own.range === 'walker',
    green: own.green,
    firing: t - own.firedAt >= 0 && t - own.firedAt < LASERS.flight,
    hit: t - own.hitAt < 0.6,
    hurt: t - own.hurtAt < 0.5,
  };
}

export function idle(t, own, drive = {}) {
  if (!own) return;
  const elapsed = THREE.MathUtils.clamp(t - own.t, 0, 0.1);
  own.t = t;
  own.phase = drive.phase ?? 'docked';
  own.seated = !!drive.seated;
  const mode = own.phase === 'orbit' ? 'fighter' : own.phase === 'docked' ? 'walker' : null;
  if (own.range && (!own.seated || own.range !== mode)) setRange(own, null);
  own.rangeSwitch.pick.visible = own.seated;
  own.bombSwitch.pick.visible = own.seated;
  own.rangeSwitch.lamp.material.color.set(own.range ? PAL.teal : '#546A77');
  own.bombSwitch.lamp.material.color.set(own.armed ? PAL.amber : own.nova && own.range ? '#B64C35' : '#546A77');
  own.bombSwitch.guard.rotation.x = own.armed ? -1.15 : 0;
  own.advanceSwitch.pick.visible = own.seated && own.range === 'walker';
  own.advanceSwitch.lamp.material.color.set(own.walk.distance < own.walk.goal ? PAL.green : '#546A77');
  own.laserSwitch.pick.visible = own.seated && own.range !== 'walker';
  own.laserSwitch.lamp.material.color.set(own.green ? PAL.green : PAL.blue);
  if (own.range === 'walker') {
    own.walk.distance = Math.min(own.walk.goal, own.walk.distance + elapsed * WALK.speed);
    own.walk.stride = own.walk.distance / WALKER_CYCLE;
    if (own.walker) {
      own.walker.set.position.z = own.walk.distance;
      pose(own.walker.parts, 0, own.walk.stride);
      for (const { shadow, foot } of own.walker.shadows) {
        shadow.position.x = foot.position.x;
        shadow.position.z = foot.position.z + 0.08;
        shadow.material.opacity = 0.72 - 0.50 * clamp((foot.position.y - 0.32) / 0.42);
      }
    }
  }

  if (own.camera && own.seated && own.camera.position.distanceToSquared(own.seat) <= 0.64) {
    own.camera.getWorldPosition(own.eye);
    own.camera.getWorldDirection(own.aim);
  } else {
    own.eye.copy(own.seat);
    own.aim.copy(AXIS);
  }
  own.eye.z += own.walk.distance;
  own.eye.y -= roomRise(own);
  if (own.range) updateRange(own);
  if (motion.shots !== own.shots) {
    if (motion.shots > own.shots && own.seated) fire(own, motion.firedAt);
    own.shots = motion.shots;
  }
  flyShots(own);
  if (own.range) {
    flyBombs(own);
    for (const { at, flare } of own.impacts) {
      const age = (t - at) / 0.46;
      flare.visible = age >= 0 && age < 1;
      if (flare.visible) showFlare(own, flare, flare.position, 0.9 + age * 2.0, 1 - age);
    }
    if (own.lock.target && !activeTarget(own, own.lock.target)) findLock(own);
  }
  if (own.hud) {
    own.hud.combat = hudState(own);
    paintCombat(t, own.hud, drive);
  }
}
