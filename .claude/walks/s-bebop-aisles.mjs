// Eye-level views down the Bebop hangar's lanes between and round the three craft: the centre
// aisle, the cross lane between the Swordfish II and the Redtail, the starboard wall lane, the way
// round the Redtail to the airlock door, the port lane past the Hammerhead and the front inside the
// gate. Copy beside run.mjs in the rig.
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const VIEWS = [
  ['aisle-centre', [0.0, 1.7, -1.6], [-0.1, 1.35, -14.0], 70],
  ['aisle-cross-swordfish-redtail', [1.2, 1.7, -11.3], [-6.6, 1.2, -11.3], 70],
  ['aisle-starboard-wall', [-5.35, 1.7, -1.3], [-5.3, 1.25, -14.0], 70],
  ['aisle-to-airlock', [-5.35, 1.7, -11.8], [-5.9, 1.1, -20.0], 70],
  ['aisle-behind-redtail', [1.0, 1.7, -19.0], [-6.5, 1.2, -19.0], 70],
  ['aisle-port-hammerhead', [5.95, 1.7, -2.0], [5.6, 1.2, -13.5], 70],
  ['aisle-front', [3.6, 1.7, -1.25], [-6.6, 1.3, -1.6], 70],
  ['aisle-overview', [5.9, 4.7, -1.5], [-2.5, 0.2, -12.0], 75],
];

export default async ({ page }, { out = path.resolve(process.argv[4]) } = {}) => {
  await mkdir(out, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.renderer);
  const shots = await page.evaluate(async (views) => {
    const [{ THREE }, hangar] = await Promise.all([import('/storyboard/rig.js'), import('/world/ships/bebop/hangar.js')]);
    const { renderer, camera: live } = window.herdrWorld;
    const inside = new THREE.Scene();
    inside.background = new THREE.Color('#111013');
    const volume = new THREE.Group();
    const zones = { hangar: new THREE.Group(), airlock: new THREE.Group() };
    volume.add(...Object.values(zones));
    const parts = hangar.build({ zones });
    inside.add(volume);
    hangar.doors(1, parts);
    hangar.idle(0, parts, { where: 'room', zone: 'hangar' });
    return views.map(([name, at, look, fov]) => {
      const camera = new THREE.PerspectiveCamera(fov, live.aspect, 0.035, 400);
      camera.position.set(...at);
      camera.lookAt(...look);
      renderer.render(inside, camera);
      return [name, renderer.domElement.toDataURL('image/png').split(',')[1]];
    });
  }, VIEWS);
  for (const [name, data] of shots) await writeFile(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
  console.log('shots', shots.map(([name]) => name).join(' '));
};
