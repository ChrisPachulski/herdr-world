// Supplemental cameras for board frames 41–43, in the ship's own jump scene.
// Copy beside run.mjs in the rig. These shots do not operate a live ship or change its berth.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SHOTS = [
  { name: '41-lane-exterior', t: 6.0, at: [-22, -5.3, -16.6], look: [0, 2.8, -0.7], fov: 52, roll: -0.26, hull: true },
  { name: '42-gate-oblique', t: 2.8, at: [155, 14, -36], look: [-35, 0, -117], fov: 59 },
  { name: '43-exit-peak', t: 8.45, at: [0, 0, 0], look: [0, 0, -1], fov: 75 },
];

export default async ({ page }, { out = path.resolve(process.argv[4]), frames = process.env.ONLY?.split(',') } = {}) => {
  const selected = frames ? SHOTS.filter(({ name }) => frames.includes(name.slice(0, 2))) : SHOTS;
  if (!selected.length) return [];
  await mkdir(out, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.renderer);
  const shots = await page.evaluate(async (settings) => {
    const [{ THREE }, { buildShip, hideGround, setGear }, { burn }, gate] = await Promise.all([
      import('/storyboard/rig.js'), import('/world/ships/index.js'),
      import('/world/ships/bebop/hull.js'), import('/world/ships/bebop/gate.js'),
    ]);
    const { renderer, camera: live } = window.herdrWorld;
    const effect = gate.create();
    const craft = buildShip('bebop');
    hideGround(craft);
    setGear(craft, 1);
    burn(craft.userData.parts, 1);
    craft.userData.parts.portRail.visible = true;
    craft.userData.parts.masts.visible = false;
    craft.rotation.y = Math.PI;
    const glint = new THREE.DirectionalLight('#FFD489', 2.0);
    glint.position.set(-9, 3, -5);
    const bounce = new THREE.HemisphereLight('#EBC68A', '#6A4C52', 0.55);
    effect.scene.add(craft, glint, bounce);
    try {
      return settings.map(({ name, t, at, look, fov, roll = 0, hull = false }) => {
        craft.visible = hull;
        effect.frame(t / gate.SECONDS.out, null);
        const camera = new THREE.PerspectiveCamera(fov, live.aspect, effect.depth.near, effect.depth.far);
        camera.position.set(...at);
        camera.lookAt(...look);
        camera.rotateZ(roll);
        renderer.render(effect.scene, camera);
        return [name, renderer.domElement.toDataURL('image/png').split(',')[1]];
      });
    } finally {
      effect.dispose();
      const geometry = new Set();
      const materials = new Set();
      craft.traverse((object) => {
        if (object.isMesh) geometry.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const item of geometry) item.dispose();
      for (const item of materials) item.dispose();
    }
  }, selected);
  for (const [name, data] of shots) await writeFile(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
  return shots.map(([name]) => name);
};
