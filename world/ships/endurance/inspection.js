// The board's stills use the ship's models in private scenes. Inspection poses never touch the
// live berth, floor plan, session orbit, room controls or the flight clock.
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { seenFrom } from '../../floorplan.js';
import { burn, INSPECTION } from './hull.js';
import { inspectHubHatch, mountTars } from './dock.js';
import { inspectSealedBed } from './habitat.js';
import { FORE_FACE, HUB, RING_Y } from './plan.js';

const hull = (at, look, fov, roll = 0, offset = [0, 0]) => ({ at, look, fov, roll, offset });
const roomAt = (zone, at, look, fov, roll = 0) => ({ zone, at, look, fov, roll });
const ringAt = (zone, [x, y, z], [a, b, c], fov) => roomAt(zone, [x, RING_Y + y, z], [a, RING_Y + b, c], fov);

// Eye and aim in the model's metres. Offset holds the subject off centre in the orbital wides.
export const STILLS = {
  '01': hull([-18, 14.0, 29.5], HUB, 43, 13),
  '02': hull([23, 14, 33], HUB, 35, -5),
  '03': hull([-20, 27, 181], HUB, 30, -8, [0.44, 0.16]),
  '04': { ...INSPECTION['04'], look: HUB, roll: -14, offset: [0.32, -0.08] },
  '05': hull([174, 58, 177], HUB, 52, -4, [0.68, 0.06]),
  '06': hull([-1.9, 3.82, 7.6], [0.48, 3.18, 4.37], 63, 17),
  '07': hull([2.9, 8.8, 9.65], [0.05, 9.65, 5.85], 57, -138),
  '08': hull([3.5, 11.5, 11], [0.20, 9.9, 5.65], 45, 12),
  '09': hull([0.80, 13.10, 11.00], [0.0, 10.10, 6.0], 58, 88),
  '10': hull([3.55, 11.06, 10.2], [0.65, 10.04, 6.67], 39, 66),
  '11': hull([7.38, 15.10, 3.43], [7.46, 11.30, 4.03], 39, 3),
  '12': hull([5.32, 4.93, -2.9], [4.04, 2.92, 2.44], 42, -17),
  '13': hull([-2.58, 4.90, 2.60], [-0.75, 8.0, 4.04], 49, -35),
  '14': hull([2.8, 14.75, 9.55], [0.07, 12.0, 5.18], 50, -21),
  '15': hull([3.56, 9.15, 5.34], [0.03, 10.09, 5.40], 46, 86),
  '16': hull([2.97, 9.49, 5.31], [0.08, 10.07, 5.34], 46, 90),
  '17': hull([2.35, 10.76, 8.40], [0.0, 10.02, FORE_FACE], 39, -12, [0.22, -0.04]),
  '18': roomAt('airlock', [0.22, 1.30, 0.58], [0.0, 0.99, 2.49], 62, -10),
  '19': roomAt('airlock', [0.33, 1.62, 1.89], [-0.54, 1.21, 0.01], 65),
  '20': roomAt('tube', [0.04, 1.33, 2.66], [0.19, 0.89, 5.53], 57, 4),
  '21': ringAt('junction', [1.04, 1.43, 3.20], [-2.00, 1.14, 3.20], 55),
  '22': ringAt('junction', [1.05, 1.45, 2.38], [-0.60, 1.15, 0.42], 58),
  '23': ringAt('junction', [1.05, 1.37, 3.35], [-4.00, 1.05, 3.07], 58),
  '24': ringAt('cryo', [-10.73, 1.47, 5.42], [-12.15, 1.23, 0.66], 56),
  '25': ringAt('cryo', [-10.45, 1.52, 5.08], [-12.16, 0.97, 2.12], 52),
  '26': { ...ringAt('cryo', [-10.69, 1.97, 2.12], [-11.79, 0.72, 3.40], 52), roll: 11 },
  '27': ringAt('cryo', [-11.46, 1.42, 4.45], [-11.91, 1.44, 5.99], 56),
  '28': ringAt('tunnel', [-6.14, 1.48, 2.39], [-7.26, 1.10, 1.48], 62),
  '29': ringAt('tunnel', [-7.14, 1.45, 2.65], [-7.35, 1.17, 1.46], 58),
  '30': ringAt('comms', [-30.50, 1.46, 4.17], [-32.06, 1.21, 0.56], 53),
  '31': ringAt('comms', [-31.45, 1.39, 2.24], [-32.03, 1.43, 0.53], 50),
  '32': ringAt('lab', [-24.36, 1.36, 3.57], [-27.25, 1.04, 0.86], 53),
  '33': ringAt('tunnel', [-7.81, 1.42, 4.66], [-7.30, 1.24, 1.60], 55),
  '34': ringAt('lab', [-24.79, 1.30, 2.70], [-26.96, 1.14, 5.55], 54),
  '35': ringAt('lab', [-27.71, 1.37, 3.45], [-29.48, 1.25, 5.46], 49),
  '36': roomAt('cockpit', [1.19, 1.63, 1.20], [4.22, 1.02, 1.20], 62),
  '37': roomAt('cockpit', [1.19, 1.42, 1.26], [3.63, 1.08, 1.20], 59),
  '38': hull([30, 53, 397], HUB, 57, -5, [0.70, -0.16]),
  '39': { ...INSPECTION['39'], at: [-3.55, 12.0, 6.84], look: [9.0, 11.2, 7.35], fov: 58, roll: 45 },
  '40': hull([132, 73, 595], HUB, 50, 13, [-0.1, -0.16]),
  '41': hull([4.70, 15.30, 9.20], [4.30, 10.80, 5.60], 64, 37),
  '42': hull([-3.60, 6.0, 9.2], [-0.50, 7.64, 4.60], 56, -12),
  '43': { ...INSPECTION['43'], at: [3.72, 6.64, 11.36], look: [1.07, 8.79, 5.87], fov: 58, roll: 22 },
  '44': { ...INSPECTION['44'], roll: 29 },
  '45': { ...INSPECTION['45'], roll: -30 },
};

const vertexShader = `
  varying vec3 surface;
  void main() {
    surface = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const planetFragment = `
  uniform int world;
  varying vec3 surface;
  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float layers(vec3 p) {
    return noise(p) * 0.51 + noise(p * 2.08 + 5.7) * 0.25
      + noise(p * 4.26 - 3.2) * 0.13 + noise(p * 9.0) * 0.07 + noise(p * 19.2) * 0.04;
  }
  void main() {
    vec3 n = normalize(surface);
    vec3 swirls = vec3(layers(n * 3.3 + 3.0), layers(n * 5.1 + 8.0), layers(n * 4.4));
    vec3 p = n * 12.0 + swirls * 4.0;
    float terrain = layers(p);
    float clouds = layers(p * vec3(1.05, 1.68, 1.0) + 8.0);
    vec3 colour;
    if (world == 0) {
      float day = smoothstep(-0.12, 0.77, dot(n, normalize(vec3(0.83, 0.44, 0.34))));
      vec3 ocean = mix(vec3(0.018, 0.075, 0.14), vec3(0.039, 0.28, 0.35), terrain);
      vec3 land = mix(vec3(0.12, 0.18, 0.11), vec3(0.39, 0.31, 0.19), terrain);
      colour = mix(ocean, land, smoothstep(0.54, 0.58, terrain));
      colour = mix(colour, vec3(0.94, 0.92, 0.85), smoothstep(0.48, 0.69, clouds));
      colour *= day;
      colour += day * pow(1.0 - max(0.0, n.z), 8.0) * vec3(0.27, 0.52, 0.75);
    } else if (world == 1) {
      float fractures = 1.0 - smoothstep(0.012, 0.067, abs(0.485 - terrain));
      float ice = smoothstep(0.35, 0.65, 0.68 * terrain + 0.32 * clouds);
      colour = mix(vec3(0.24, 0.36, 0.40), vec3(0.98, 0.94, 0.81), 0.42 + 0.57 * ice);
      colour *= 0.84 + 0.24 * layers(p * 7.3) - 0.20 * fractures * (1.0 - ice);
    } else {
      float latitude = dot(n, normalize(vec3(0.37, 0.91, 0.17)));
      float bands = 0.53 + 0.18 * sin(latitude * 48.0) + 0.10 * sin(latitude * 83.0 + 1.2);
      float day = smoothstep(-0.19, 0.71, dot(n, normalize(vec3(-0.76, 0.62, 0.27))));
      colour = mix(vec3(0.33, 0.22, 0.14), vec3(0.88, 0.69, 0.47), bands);
      colour *= day * (0.87 + clouds * 0.18) + 0.008;
    }
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

const ringFragment = `
  varying vec3 surface;
  void main() {
    float r = (length(surface.xy) - 1.24) / 1.05;
    float cassini = smoothstep(0.020, 0.037, abs(r - 0.63));
    float ribbons = 0.55 + 0.20 * sin(512.0 * r) + 0.15 * sin(81.0 * r);
    float edge = smoothstep(0.0, 0.05, r) * (1.0 - smoothstep(0.92, 1.0, r));
    gl_FragColor = vec4(vec3(0.83, 0.65, 0.52), ribbons * edge * cassini * 0.7);
    #include <colorspace_fragment>
  }
`;

const vector = (at) => new THREE.Vector3(...at);

// Camera-plane offsets are in fractions of the visible half-width and half-height.
function distant(camera, x, y, distance) {
  const height = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const projection = camera.projectionMatrix.elements;
  x += projection[8];
  y += projection[9];
  return vector([x * height * camera.aspect, y * height, -distance]).applyQuaternion(camera.quaternion).add(camera.position);
}

function planet(kind, camera, x, y, size) {
  const depth = 3600;
  const scale = size * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const root = new THREE.Group();
  root.position.copy(distant(camera, x, y, depth));
  root.quaternion.copy(camera.quaternion);
  root.scale.setScalar(scale);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 80, 48), new THREE.ShaderMaterial({
    vertexShader, fragmentShader: planetFragment, uniforms: { world: { value: kind } }, toneMapped: false,
  }));
  root.add(globe);
  if (kind === 2) {
    globe.scale.y = 0.91;
    const rings = new THREE.Mesh(new THREE.RingGeometry(1.24, 2.29, 128), new THREE.ShaderMaterial({
      vertexShader, fragmentShader: ringFragment, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    }));
    rings.rotation.set(1.42, 0.20, -0.22);
    root.add(rings);
  }
  return root;
}

const PLANETS = {
  '03': [1, 0, -0.2, 2.4],
  '04': [1, 0, -0.2, 2.4],
  '05': [0, -0.98, 0.02, 2.10],
  '06': [0, 0.0, -0.5, 1.65],
  '07': [0, -0.24, 1.0, 1.45],
  '08': [0, -0.24, -0.55, 1.3],
  '09': [2, -0.82, -0.49, 1.4],
  '13': [2, -1.2, -0.53, 1.4],
  '14': [1, 0, -0.2, 2.0],
  '17': [0, 0.11, -0.78, 1.17],
  '27': [0, 0.18, -0.3, 1.45],
  '30': [2, 0.77, -0.14, 1.15],
  '31': [2, 0.77, -0.14, 1.15],
  '36': [0, -0.44, -0.85, 1.0],
  '37': [0, -0.44, -0.85, 1.0],
  '38': [2, -1.12, 0.4, 2.40],
};

const RIM_LIGHT = new Set(['03', '04', '14', '44', '45']);
const EXTERIOR_KEYS = {
  '01': [-36, 23, 15],
  '02': [18, 34, 11],
  '06': [-15, -9, 31],
  '10': [20, 28, 30],
  '11': [-16, 28, 11],
  '12': [-15, 17, -28],
  '13': [-28, -23, -6],
  '15': [33, 24, 8],
  '16': [33, 16, 6],
  '17': [14, 18, 29],
  '41': [25, -18, 31],
  '42': [24, -18, 28],
  '43': [27, -20, 21],
};
const ROOM_REFLECTIONS = {
  '18': [[-0.75, 1.72, 1.40], '#FFF0DD', 3.2],
  '23': [[-1.13, RING_Y + 1.83, 2.31], '#EEE7D1', 1.7],
  '26': [[-12.40, RING_Y + 1.9, 2.63], '#F4F0E3', 2.6],
  '28': [[-6.38, RING_Y + 1.95, 2.69], '#DDECF1', 2.0],
  '29': [[-7.91, RING_Y + 2.04, 2.00], '#DDECF1', 2.3],
  '33': [[-7.90, RING_Y + 1.93, 2.72], '#E3EEF4', 2.3],
  '36': [[2.33, 2.04, 0.11], '#C7D9EC', 2.7],
  '37': [[2.14, 2.06, 1.37], '#D5E7F4', 2.3],
};
const flightCoordinates = ([x, y, z]) => [-x, y, -z];

export function photography(endurance, renderer, aspect) {
  const paint = kit(endurance.accent, endurance.paint);
  const orbit = new THREE.Scene();
  const root = new THREE.Group();
  orbit.add(root);
  const ship = endurance.build(root, paint);
  ship.view.within = null; // Close exterior cameras also see the intact surface of the built hull.
  endurance.interior.doors(0, ship);
  const key = new THREE.DirectionalLight('#FFF1D8', 2.75);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, bottom: -12, top: 12, near: 1, far: 90 });
  key.shadow.normalBias = 0.014;
  key.target.position.set(0, 10, 4);
  const fill = new THREE.HemisphereLight('#BDCAD8', '#443B33', 0.45);
  const grazing = new THREE.PointLight('#FFE1AA', 0, 8);
  grazing.position.set(2.6, 9.55, 5.15);
  orbit.add(key, key.target, fill, grazing);

  let room, parts, effect;
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.045, 18000);
  const context = new THREE.Group();
  const repair = [];
  const view = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const aperture = new THREE.Sphere();

  function rooms(shot, zone) {
    if (!room) {
      room = new THREE.Scene();
      parts = endurance.interior.build(room, paint);
    }
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const visible = seenFrom(endurance.interior.plan, zone, ({ at: [x, y, z], span: [wide, high] }) => {
      aperture.center.set(x, y + high / 2, z);
      aperture.radius = Math.hypot(wide, high) / 2;
      return view.intersectsSphere(aperture);
    }, shot === '23' ? 1 : 2);
    for (const group of room.children) if (group.userData.zone) group.visible = visible.has(group.userData.zone);
    endurance.idle(0, null, null, parts, { zone });
    if (shot === '18') {
      inspectHubHatch(room, true);
      repair.push(() => inspectHubHatch(room, false));
    }
    if (shot === '37') {
      const mounted = mountTars(room.getObjectByName('zone:cockpit'));
      repair.push(() => mounted.removeFromParent());
    }
    if (shot === '29') {
      const stance = endurance.interior.controls.find(({ id }) => id === 'tars');
      stance.move(1, parts, { on: true, count: 1 });
      repair.push(() => stance.move(1, parts, { on: false, count: 3 }));
    }
    if (shot === '25') {
      const lid = endurance.interior.controls.find(({ id }) => id === 'pod2');
      lid.move(1, parts, { on: true, count: 1 });
      repair.push(() => lid.move(1, parts, { on: false, count: 2 }));
    }
    if (shot === '26') repair.push(inspectSealedBed(parts.hab, 1));
    return room;
  }

  return (shot, { at, look, fov, roll = 0, offset = [0, 0], zone } = STILLS[shot]) => {
    const warp = shot === '39' || shot === '40';
    const coordinates = warp ? flightCoordinates : (p) => p;
    camera.fov = fov;
    camera.position.fromArray(coordinates(at));
    camera.quaternion.identity();
    camera.lookAt(...coordinates(look));
    camera.rotateZ(THREE.MathUtils.degToRad(roll));
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= offset[0];
    camera.projectionMatrix.elements[9] -= offset[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    let scene = orbit;
    if (zone) scene = rooms(shot, zone);
    else if (warp) {
      effect ??= endurance.interior.flight.create();
      const approach = shot === '39';
      const direction = distant(camera, approach ? 0.23 : -0.06, approach ? 0.01 : 1.18, 1).sub(camera.position).normalize();
      effect.frame(approach ? 0.44 : 0.69, camera, true, { direction, radius: approach ? 0.17 : 0.53 });
      scene = effect.scene;
    } else {
      ship.view.inspect(shot, shot === '43' ? 0.82 : 1);
      if (shot === '02') ship.view.spin.rotateZ(2.30);
      burn(ship, shot === '12' ? 1 : 0);
      const principal = vector(EXTERIOR_KEYS[shot] ?? (RIM_LIGHT.has(shot) ? [-19, 11, -34] : [-18, 19, 27]));
      if (shot === '44' || shot === '45') principal.copy(camera.getWorldDirection(new THREE.Vector3())).multiplyScalar(40).add(vector([3, 8, 0]));
      key.position.copy(key.target.position).add(principal);
      key.intensity = RIM_LIGHT.has(shot) ? 2.0 : 2.55;
      fill.intensity = RIM_LIGHT.has(shot) ? 0.065 : 0.34;
      const collar = shot === '15' || shot === '16';
      grazing.intensity = collar ? 13 : 0;
      if (collar) fill.intensity = 0.46;
    }

    const colour = new THREE.Color('#030407');
    if (!warp) scene.background = colour;
    scene.add(context);
    if (PLANETS[shot]) {
      const [kind, x, y, size] = PLANETS[shot];
      context.add(planet(kind, camera, x, y, size));
      if (zone) {
        const bounce = new THREE.DirectionalLight(shot === '30' || shot === '31' ? '#E5BFA1' : '#A6CDD9', 0.32);
        bounce.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(8));
        bounce.target.position.copy(camera.position);
        context.add(bounce, bounce.target);
      }
    }
    if (ROOM_REFLECTIONS[shot]) {
      const [at, colour, power] = ROOM_REFLECTIONS[shot];
      const bounce = new THREE.PointLight(colour, power, 4);
      bounce.position.fromArray(at);
      context.add(bounce);
    }
    const shadow = renderer.shadowMap;
    const shadows = shadow.enabled;
    const shadowUpdate = shadow.needsUpdate;
    shadow.enabled = !zone && !warp;
    shadow.needsUpdate = true;
    try {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    } finally {
      shadow.enabled = shadows;
      shadow.needsUpdate = shadowUpdate;
      context.removeFromParent();
      context.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
      context.clear();
      for (const restore of repair.splice(0)) restore();
      ship.view.inspect();
    }
  };
}
