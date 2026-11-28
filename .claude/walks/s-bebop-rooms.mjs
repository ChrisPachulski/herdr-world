// Board views from the Bebop's built rooms, including the gate through the real window renderer.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SHOTS = [
  ['23-bridge-wide', 'bridge', [1.46, 7.04, -4.01], [0.06, 6.06, 0.26], 66],
  ['25-helm-console', 'bridge', [-0.06, 6.18, -0.42], [0, 5.88, -2.43], 56],
  ['26-grid-console', 'bridge', [-0.46, 6.47, -4.4], [-2.04, 6.12, -3.29], 64],
  ['27-sunset-windows', 'bridge', [0.1, 6.24, -1.46], [0.04, 6.29, 0.35], 72],
  ['28-seat-pipes', 'bridge', [-1.34, 6.03, -2.16], [0.05, 5.94, -2.65], 58],
  ['28-seated', 'bridge', 'helm', null, 64],
  ['29-living-wide', 'living', [-2.36, 0.91, -33.44], [0.8, 0.72, -37.04], 67],
  ['30-living-above-rail', 'living', [-0.74, 1.67, -31.95], [0.94, -0.22, -35.84], 60],
  ['31-couch-and-stair', 'living', [2.28, 0.64, -34.0], [0.19, 0.43, -36.91], 72],
  ['32-living-from-tube', 'pathway', [-0.66, 1.70, -29.28], [-0.43, 0.18, -35.55], 71],
  ['33-living-table', 'living', [1.36, 2.91, -37.11], [0.88, 0.16, -35.51], 64],
  ['34-living-gallery', 'living', [-0.7, 0.6, -34.03], [1.58, 1.25, -38.29], 62],
  ['35-living-rail', 'living', [0.24, 0.55, -35.26], [1.86, 1.67, -38.41], 63],
  ['36-pathway-axis', 'pathway', [0, 1.30, -21.82], [0, 1.31, -29.8], 70],
  ['37-galley-branch', 'pathway', [0.6, 1.63, -24.93], [-0.5, 1.1, -30.32], 68],
  ['38-hatch-reverse', 'living', 'hatch', null, 65],
  ['42-approach-through-glass', 'bridge', 'helm', null, 64],
  ['43-exit-through-glass', 'bridge', 'helm', null, 64],
  ['44-registry', 'bridge', 'chart', null, 37],
  ['45-bounty-crt', 'living', 'tv', null, 43],
];

export default async ({ page }, { out = path.resolve(process.argv[4]), frames = process.env.ONLY?.split(',') } = {}) => {
  const selected = frames ? SHOTS.filter(([name]) => frames.includes(name.slice(0, 2))) : SHOTS;
  if (!selected.length) return [];
  await mkdir(out, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.renderer);
  const images = await page.evaluate(async (shots) => {
    const [{ THREE }, { kit }, { default: bebop }, plan, { createWindows }] = await Promise.all([
      import('/storyboard/rig.js'), import('/storyboard/shipkit.js'), import('/world/ships/bebop.js'),
      import('/world/ships/bebop/plan.js'), import('/world/outside.js'),
    ]);
    const { renderer, camera: live } = window.herdrWorld;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101017');
    const paint = kit(bebop.accent, bebop.paint);
    const room = bebop.interior.build(scene, paint);
    const zones = scene.children.filter(({ userData }) => userData.zone);
    const windows = createWindows(scene);
    const gate = bebop.interior.flight.create({ outbound: true });
    const orientation = new THREE.Group();
    orientation.rotation.y = Math.PI;
    orientation.updateMatrixWorld(true);
    const toHull = new THREE.Matrix4().makeScale(1 / plan.GROW, 1 / plan.GROW, 1 / plan.GROW);
    toHull.setPosition(...plan.SILL);
    const sky = new THREE.Scene();
    const backdrop = new THREE.Mesh(new THREE.SphereGeometry(800, 22, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { sunset: { value: 0 } },
      vertexShader: `
        varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform float sunset;
        varying vec3 ray;
        void main() {
          vec3 n = normalize(ray);
          float haze = exp(-abs(n.y + 0.055) * 8.);
          float cloud = 0.5 + 0.19 * sin(n.x * 43. + n.y * 37.) + 0.105 * sin(n.x * 96. - n.y * 74.);
          vec3 dusk = mix(vec3(0.022, 0.018, 0.046), vec3(0.67, 0.27, 0.105), haze * cloud);
          float ground = 1. - smoothstep(-0.07, -0.057, n.y);
          float grain = 0.55 + 0.25 * sin(n.x * 42. + n.y * 50.) * sin(n.y * 27. - n.x * 33.);
          vec3 rock = mix(vec3(0.13, 0.047, 0.036), vec3(0.37, 0.16, 0.103), grain);
          gl_FragColor = vec4(mix(dusk * (0.55 + sunset * 0.45), rock, ground * (1. - sunset)), 1.);
        }`,
    }));
    sky.add(backdrop);
    const reverse = new THREE.DirectionalLight('#BBD6FF', 1.4);
    reverse.position.set(1.8, 3.2, plan.LIVING_LAYOUT.hatch.at[2] - 2.25);
    reverse.target.position.set(1.9, 2.1, plan.LIVING_LAYOUT.hatch.at[2]);
    scene.add(reverse, reverse.target);
    const named = (name) => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3()).toArray();
    scene.updateMatrixWorld(true);
    const chart = named('bebop-chart');
    const tv = named('bebop-tv-screen');
    const [hx, hy, hz] = plan.LIVING_LAYOUT.hatch.at;
    const poses = {
      helm: [plan.HELM.eye, plan.HELM.look],
      chart: [[chart[0] + 0.012, chart[1] + 0.39, chart[2] - 0.58], chart],
      tv: [[tv[0] - 0.045, tv[1] + 0.075, tv[2] - 0.94], tv],
      hatch: [[hx + 0.12, hy, hz - 2.24], [hx, hy + 0.01, hz - 0.11]],
    };
    const tvControl = bebop.interior.controls.find(({ id }) => id === 'living-tv');
    const chartControl = bebop.interior.controls.find(({ id }) => id === 'bridge-chart');
    try {
      return shots.map(([name, zone, eye, target, fov]) => {
        const prefix = name.slice(0, 2);
        const jump = prefix === '42' || prefix === '43';
        const joined = ['32', '36', '37'].includes(prefix) ? 'living' : null;
        for (const part of zones) part.visible = part.userData.zone === zone || part.userData.zone === joined
          || (prefix === '37' && part.userData.zone === 'kitchen');
        reverse.visible = prefix === '38';
        if (prefix === '45') tvControl.move(1, room, { on: true, count: 1 });
        if (prefix === '44') chartControl.move(1, room, { on: true, count: 1 });
        bebop.idle(1.67, {}, null, room, { where: 'room', zone, phase: jump ? 'jump' : 'docked', flight: Number(jump) });
        if (prefix === '38') room.living.hatch.rotation.y = -0.76;
        bebop.interior.doors(0, {}, room);
        const camera = new THREE.PerspectiveCamera(fov, live.aspect, 0.035, 1200);
        const [at, look] = poses[eye] ?? [eye, target];
        camera.position.set(...at);
        camera.lookAt(...look);
        camera.updateMatrixWorld();
        if (zone === 'bridge') {
          backdrop.material.uniforms.sunset.value = prefix === '27' ? 1 : 0;
          const outside = jump
            ? { scene: gate.scene, craft: orientation, depth: gate.depth, before: (eye) => gate.frame(prefix === '43' ? 0.845 : 0.28, eye) }
            : { scene: sky, craft: orientation, depth: { near: 0.1, far: 1200 } };
          windows.render(renderer, camera, outside, toHull);
        }
        renderer.render(scene, camera);
        return [name, renderer.domElement.toDataURL('image/png').split(',')[1]];
      });
    } finally {
      gate.dispose();
      windows.dispose();
      backdrop.geometry.dispose();
      backdrop.material.dispose();
    }
  }, selected);
  for (const [name, data] of images) await writeFile(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
  return images.map(([name]) => name);
};
