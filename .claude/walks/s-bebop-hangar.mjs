// Board frame 18 and the shutter and airlock states. Copy beside run.mjs in the rig.
// The preview builds its own room and hull, leaving the parked craft and berth alone.
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const DECK = [
  ['14-night-launch', 1, 0.99, [0.6, 3.75, 12.0], [0, 5.6, 3.8], 64],
  ['15-shutter-shut', 0, null, [2.25, 4.10, 6.8], [0.1, 4.5, 3.15], 58],
  ['15-shutter-half', 0.52, null, [2.25, 4.10, 6.8], [0.1, 4.5, 3.15], 58],
  ['16-threshold', 1, null, [-0.46, 3.95, 5.85], [0.05, 3.76, -0.9], 60],
  ['18-before-sill', 1, 0.32, [-3.1, 3.4, 5.8], [0, 3.82, 3.3], 57],
  ['18-through-gate', 1, 0.43, [-4.3, 3.14, 6.21], [0, 3.98, 4.12], 66],
  ['18-over-head', 1, 0.99, [-10.7, 5.8, 11.5], [0, 6.8, 3.4], 56],
];

const ROOM = [
  ['19-vault', [-6.64, 1.30, -0.18], [-4.64, 1.57, -5.47], 85],
  ['19-lamp-bank', [-4.83, 2.24, -5.95], [-3.75, 5.87, -7.48], 49],
  ['20-swordfish', [-6.67, 1.12, -5.25], [-3.24, 2.14, -5.34], 78],
  ['21-catwalk', [4.08, 6.45, -6.75], [2.1, 1.84, -7.5], 72],
  ['22-ladder', [-2.65, 1.5, -12.35], [-6.69, 2.65, -12.77], 83],
  ['39-airlock-leaf', [-5.87, 1.32, -17.16], [-5.86, 1.25, -20.12], 54],
  ['40-outer-hatch', [-5.83, 1.56, -20.68], [-5.92, 1.26, -22.58], 60, 0.17],
];

export default async ({ page }, { out = path.resolve(process.argv[4]), frames = process.env.ONLY?.split(',') } = {}) => {
  const selected = ([name]) => !frames || frames.includes(name.slice(0, 2));
  const deck = DECK.filter(selected);
  const room = ROOM.filter(selected);
  if (!deck.length && !room.length) return [];
  await mkdir(out, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.renderer);
  const shots = await page.evaluate(async ({ deck, room }) => {
    const [{ THREE }, { buildShip, hideGround }, plan, hangar, hull] = await Promise.all([
      import('/storyboard/rig.js'), import('/world/ships/index.js'), import('/world/ships/bebop/plan.js'),
      import('/world/ships/bebop/hangar.js'), import('/world/ships/bebop/hull.js'),
    ]);
    const { renderer, camera: live } = window.herdrWorld;
    const outside = new THREE.Scene();
    const inside = new THREE.Scene();
    outside.background = new THREE.Color('#080B14');
    inside.background = new THREE.Color('#111013');
    const craft = buildShip('bebop');
    hideGround(craft);
    const fittings = craft.userData.parts;
    fittings.portRail.visible = true;
    hangar.cockpit(craft, craft.userData.paint, fittings);
    outside.add(craft);
    const volume = new THREE.Group();
    const zones = { hangar: new THREE.Group(), airlock: new THREE.Group() };
    volume.add(...Object.values(zones));
    const parts = hangar.build({ zones });
    const parked = volume.getObjectByName('bebop-swordfish');
    const launch = hangar.swordfishLaunch(volume);
    const direct = new THREE.DirectionalLight('#D7DBF8', 2.0);
    direct.position.set(-5.1, 8.6, 6.3);
    const bounce = new THREE.HemisphereLight('#9EA7C6', '#4E3D43', 0.46);
    outside.add(volume, direct, bounce);
    volume.position.set(...plan.THRESHOLD.ship);
    volume.scale.setScalar(1 / plan.GROW);
    // Scale the practicals' reach and falloff with the room at its hull size.
    const lights = [];
    volume.traverse((o) => {
      if (!o.isPointLight) return;
      lights.push([o, o.intensity, o.distance]);
      o.distance /= plan.GROW;
      o.intensity /= plan.GROW ** o.decay;
    });
    const seed = (i) => {
      const v = Math.sin(i * 71.183 + 1.8) * 43758.5453;
      return v - Math.floor(v);
    };
    const stars = new THREE.BufferGeometry();
    const points = [];
    for (let i = 0; i < 3400; i += 1) {
      const y = seed(i * 2) * 2 - 1;
      const t = seed(i * 2 + 1) * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      points.push(175 * r * Math.cos(t), 175 * y, 175 * r * Math.sin(t));
    }
    stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    outside.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#9197AC', size: 0.17, toneMapped: false })));
    const shot = (scene, name, at, look, fov, roll = 0) => {
      const camera = new THREE.PerspectiveCamera(fov, live.aspect, 0.035, 400);
      camera.position.set(...at);
      camera.lookAt(...look);
      camera.rotateZ(roll);
      renderer.render(scene, camera);
      return [name, renderer.domElement.toDataURL('image/png').split(',')[1]];
    };
    const done = deck.map(([name, ajar, p, at, look, fov]) => {
      parked.visible = p === null;
      launch.root.visible = p !== null;
      if (p !== null) launch.frame(p);
      hull.doors(ajar, fittings);
      hangar.doors(ajar, parts, fittings);
      hangar.idle(0, parts, { where: 'porch' });
      return shot(outside, name, at, look, fov);
    });
    inside.add(volume);
    volume.position.set(0, 0, 0);
    volume.scale.setScalar(1);
    for (const [light, power, reach] of lights) {
      light.distance = reach;
      light.intensity = power;
    }
    launch.root.visible = false;
    parked.visible = true;
    hangar.doors(0, parts);
    const claw = hangar.controls.find(({ id }) => id === 'hangar-harpoon');
    for (const [name, at, look, fov, roll] of room) {
      const isAirlock = name.startsWith('40');
      const open = parts.leaf.rotation.y;
      if (name.startsWith('39')) parts.leaf.rotation.y = -0.44;
      claw.move(name.startsWith('21') ? 0.1 : 0, parts);
      hangar.idle(0, parts, { where: 'room', zone: isAirlock ? 'airlock' : 'hangar' });
      done.push(shot(inside, name, at, look, fov, roll));
      parts.leaf.rotation.y = open;
    }
    return done;
  }, { deck, room });
  for (const [name, data] of shots) await writeFile(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
  return shots.map(([name]) => name);
};
