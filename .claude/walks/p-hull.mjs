// The Bebop's hull from the cameras of its reference frames, berthed, written to <outdir>/<NN>.png,
// and each paired with its frame (frame left, ours right) to <outdir>/pair-<NN>.jpg.
//
//   BERTH=bebop PORT=<port> UNCAP=1 node run.mjs "" p-hull.mjs <outdir>
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const SHIP = 'bebop';
const REFS = process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', SHIP);
const OURS = path.resolve(process.argv[4]);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

// [NN, camera, target, fov, roll, gate 0 shut to 1 open, burn or null]
const SHOTS = [
  ['01', [17, 2.6, 17], [0, 4.2, 7.5], 40, 0, 0, null],
  ['02', [0, 2.2, 32], [0, 5.0, 0], 32, 0, 0, null],
  ['03', [0, 3.0, -36], [0, 5.5, -6], 38, 0, 0, null],
  ['04', [12, 15, -29], [0, 4.0, -2], 44, 0, 0, null],
  ['05', [12, 15, -29], [0, 4.0, -2], 44, 0, 0, 1],
  ['06', [8, 0.6, -18], [0, 5.5, -5], 58, 0, 0, null],
  ['09', [7, 22, 15], [0, 3.6, 5.5], 46, 22, 0, null],
  ['10', [11, 5.4, 0.7], [3.4, 5.4, 0.7], 30, 0, 0, null],
  ['11', [6.5, 7.0, 0.5], [1.75, 8.2, -5.0], 55, 0, 0, null],
  ['14', [0, 5.3, 10.5], [0, 7.0, 3.0], 60, 0, 0, null],
  ['15', [2.4, 5.3, 8.6], [-0.6, 5.0, 3.0], 55, 0, 0, null],
  ['18', [0.9, 5.3, 5.6], [0, 6.4, 3.0], 70, 0, 0, null],
  ['24', [0, 8.0, 8.5], [0, 7.0, 3.0], 46, 0, 0, null],
  ['40', [-7.5, 1.3, -7.9], [-2.6, 2.6, -7.9], 34, 0, 0, null],
  ['41', [-12, 9, 18], [0, 4.5, 0], 45, 12, 0, null],
  ['porch', [7.6, 1.7, 7.4], [0.6, 6.2, 1.0], 62, 0, 0, null],
  ['dock', [12, 3.0, 11], [3.5, 2.6, 6.5], 50, 0, 0, null],
  ['belly', [9, 0.4, 2], [0, 1.2, 1], 60, 0, 0, null],
  ['burn', [16, 9, -30], [0, 4, -16], 55, 0, 0, 1],
];

export default async ({ page, wait }) => {
  mkdirSync(OURS, { recursive: true });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  await wait(4000);
  for (const [nn, at, target, fov, roll, gate, burn] of SHOTS) {
    if (ONLY && !ONLY.includes(nn)) continue;
    const url = await page.evaluate(async ({ id, at, target, fov, roll, gate, burn }) => {
      const W = window.herdrWorld;
      const scene = W.scene;
      const key = W.sorties.list().find((s) => s.id === id)?.key;
      const craft = W.sorties.craft(key)?.craft ?? null;
      if (!craft) return null;
      const hidden = [];
      scene.traverse((o) => {
        if (o !== craft && o.visible && o.userData?.spec && o.userData.hull) {
          o.visible = false;
          hidden.push(o);
        }
      });
      const Cam = W.camera.constructor;
      const V = W.camera.position.constructor;
      craft.updateWorldMatrix(true, true);
      const p = (v) => craft.localToWorld(new V(...v));
      const cam = new Cam(fov, W.camera.aspect, 0.1, 4000);
      cam.layers.mask = W.camera.layers.mask;
      cam.up.copy(p([0, 1, 0]).sub(p([0, 0, 0])).normalize());
      cam.position.copy(p(at));
      cam.lookAt(p(target));
      cam.rotateZ((roll * Math.PI) / 180);
      cam.updateMatrixWorld();
      const hull = await import('/world/ships/bebop/hull.js');
      const parts = craft.userData.parts;
      if (burn !== null) hull.burn(parts, burn);
      if (gate) hull.doors(gate, parts);
      W.renderer.render(scene, cam);
      const shot = W.renderer.domElement.toDataURL('image/png');
      hull.burn(parts, 0);
      hull.doors(0, parts);
      for (const o of hidden) o.visible = true;
      return shot;
    }, { id: SHIP, at, target, fov, roll, gate, burn });
    if (!url) {
      console.log(`  ${nn}: no Bebop found to draw`);
      continue;
    }
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
    const frame = readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${nn}-`));
    if (!frame) continue;
    execFileSync('magick', [
      '(', path.join(REFS, 'frames', frame), '-resize', 'x600', ')',
      '(', file, '-resize', 'x600', ')',
      '+append', '-quality', '85', path.join(OURS, `pair-${nn}.jpg`),
    ]);
    console.log(`PAIR ${path.join(OURS, `pair-${nn}.jpg`)}`);
  }
};
