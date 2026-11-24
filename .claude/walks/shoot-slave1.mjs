// For the Slave I shot script (p-slave1.mjs): a berth in this page, a camera that can be put anywhere in
// the ship's own coordinates for one picture, the other ships put out of sight while it is taken,
// the hull posed by its own code (ramp, swing, gear, thrusters), and a bare shot with no HUD.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { berth } from './walk-with-berth.mjs';

export const SHIP = 'slave1';

// Berth a Slave I in this page (skipped if a bridge berths one) and wait for it to stand docked.
export async function berthed(page) {
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
}

// Install the camera: while window.__view is set, each picture is taken from it. `frame` is
// 'hull' (the berthed craft's coordinates) or 'room' (the room's, which are the hull's own). The
// world's own camera is put back after the picture, so walking and the seat are not disturbed.
export async function install(page) {
  await page.evaluate((id) => {
    const w = window.herdrWorld;
    if (w.__installed) return;
    w.__installed = true;
    const cam = w.camera;
    const keep = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, near: cam.near, far: cam.far, set: false };
    const pre = w.voyage.prerender;
    w.voyage.prerender = (renderer) => {
      const v = window.__view;
      if (v) {
        keep.p.copy(cam.position);
        keep.q.copy(cam.quaternion);
        keep.fov = cam.fov;
        keep.near = cam.near;
        keep.far = cam.far;
        keep.set = true;
        let eye = cam.position.clone().set(...v.eye);
        let look = cam.position.clone().set(...v.look);
        let up = cam.up.clone().set(0, 1, 0);
        if (v.frame === 'hull' || v.frame === 'berth') {
          const key = w.sorties.list().find((s) => s.id === id)?.key;
          const craft = key ? w.sorties.craft(key)?.craft : null;
          if (craft) {
            craft.updateWorldMatrix(true, false);
            if (v.frame === 'hull') {
              eye = craft.localToWorld(eye);
              look = craft.localToWorld(look);
            } else {
              // Fixed to the berth: the craft's place and turn before any lift, so it is seen rising.
              const m = craft.matrix.clone().compose(craft.userData.base ?? craft.position, craft.quaternion, craft.scale);
              m.premultiply(craft.parent.matrixWorld);
              eye.applyMatrix4(m);
              look.applyMatrix4(m);
            }
          }
        }
        window.__eye = [eye.x, eye.y, eye.z];
        cam.position.copy(eye);
        cam.up.copy(up);
        cam.lookAt(look);
        if (v.roll) cam.rotateZ(v.roll);
        cam.fov = v.fov ?? cam.fov;
        if (v.near) cam.near = v.near;
        if (v.far) cam.far = v.far;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld(true);
      }
      return pre.call(w.voyage, renderer);
    };
    const render = w.renderer.render.bind(w.renderer);
    w.renderer.render = (scene, c) => {
      render(scene, c);
      if (c === cam && keep.set) {
        keep.set = false;
        cam.position.copy(keep.p);
        cam.quaternion.copy(keep.q);
        cam.fov = keep.fov;
        cam.near = keep.near;
        cam.far = keep.far;
        cam.updateProjectionMatrix();
      }
    };
  }, SHIP);
}

// Put every other ship and the roaming crew out of sight (or back), so nothing stands between
// the camera and the hull; and the HUD off the picture.
export async function alone(page, on = true) {
  await page.evaluate(([id, hide]) => {
    const w = window.herdrWorld;
    for (const s of w.sorties.list()) {
      if (s.id === id) continue;
      const c = w.sorties.craft(s.key)?.craft;
      if (c) c.visible = !hide;
    }
    w.scene.traverse((o) => {
      if (o.userData?.droid || o.name?.startsWith?.('crew')) o.visible = !hide;
    });
  }, [SHIP, on]);
}

// The berthed hull posed by its own code: ramp (0 shut to 1 down), swing (0 lying to 1
// standing), gear (0 down to 1 folded), thrusters (0 off to 1 full), and lifted `lift` metres.
export async function pose(page, { ramp = 0, swing = 0, gear = 0, burn = 0, lift = 0, clear = 0, spin = 0 } = {}) {
  return page.evaluate(async ([id, o]) => {
    const w = window.herdrWorld;
    const key = w.sorties.list().find((s) => s.id === id)?.key;
    const craft = key ? w.sorties.craft(key)?.craft : null;
    if (!craft) return null;
    const hull = await import('/world/ships/slave1/hull.js');
    const index = await import('/world/ships/index.js');
    const flight = await import('/world/ships/slave1/flight.js');
    const parts = craft.userData.parts;
    craft.userData.base ??= craft.position.clone();
    hull.doors(o.ramp, parts);
    flight.upright(parts.body, o.swing);
    index.setGear(craft, o.gear);
    flight.burn(parts, o.burn);
    flight.stow(parts, Math.min(1, o.burn * 4));   // the ramp closed up off the berth, as flight.stance has it
    craft.position.copy(craft.userData.base);
    craft.rotation.set(0, (o.spin * Math.PI) / 180, 0);
    craft.updateWorldMatrix(true, true);
    // Lifted so the lowest point of the posed hull stands `clear` over the deck, or by `lift`.
    let up = o.lift;
    if (o.clear) {
      const THREE = craft.position.constructor;
      let low = Infinity;
      const v = new THREE();
      parts.body.traverse((m) => {
        if (!m.isMesh || !m.visible) return;
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 7) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          low = Math.min(low, v.y);
        }
      });
      const floor = craft.parent.localToWorld(craft.userData.base.clone()).y;
      up = Math.max(0, floor + o.clear - low);
    }
    craft.position.y += up;
    craft.updateWorldMatrix(true, true);
    // The middle of the posed hull, in the craft's own coordinates, for a camera to aim at.
    const THREE = craft.position.constructor;
    const lo = new THREE(Infinity, Infinity, Infinity);
    const hi = new THREE(-Infinity, -Infinity, -Infinity);
    const v = new THREE();
    const inv = craft.matrixWorld.clone().invert();
    parts.body.traverse((m) => {
      if (!m.isMesh || !m.visible) return;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 11) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        lo.min(v);
        hi.max(v);
      }
    });
    const mid = lo.clone().add(hi).multiplyScalar(0.5);
    return { up, mid: [mid.x, mid.y, mid.z], size: [hi.x - lo.x, hi.y - lo.y, hi.z - lo.z] };
  }, [SHIP, { ramp, swing, gear, burn, lift, clear, spin }]);
}

// A picture from `view` ({ frame, eye, look, fov, roll }), with the HUD and every panel hidden.
export async function bare(page, file, view, settle = 700) {
  await page.evaluate((v) => { window.__view = v; }, view);
  const tag = await page.addStyleTag({ content: 'body > *:not(#view):not(#warp):not(#shade) { visibility: hidden !important; }' });
  await page.waitForTimeout(settle);
  await mkdir(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file });
  await tag.evaluate((n) => n.remove()).catch(() => {});
  const eye = await page.evaluate(() => { window.__view = null; return window.__eye; });
  console.log(`shot ${file}${eye ? ` eye ${eye.map((k) => k.toFixed(1)).join(' ')}` : ''}`);
  return file;
}

// An orbit about `target` in the hull's coordinates: az in degrees (0 from +z, the canopy end;
// 90 from +x, port; 180 from -z, the base; -90 from starboard), el in degrees up, dist in metres.
export function orbit(target, az, el, dist, fov = 45, extra = {}) {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  const eye = [target[0] + dist * Math.sin(a) * Math.cos(e), target[1] + dist * Math.sin(e), target[2] + dist * Math.cos(a) * Math.cos(e)];
  return { frame: 'hull', eye, look: target, fov, ...extra };
}
