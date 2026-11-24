// Pointing at a ship's controls the way the owner does, for any walk: standing, the head turned
// straight at the part; seated, the cursor held at an edge of the view (world/edgelook.js) until the
// part lies on the open view. Then the pointer is tried where the part's pick is the first struck
// of all the room's controls, and the control is worked. The same for every ship, so each walk
// names only its own parts.
//
//   const { reach, glance, frames } = reacher({ page, wait, press, point, leg, parts });
//   await reach('lancer-throttle', 'lancer-throttle', { stand: false });
import { rep, aim } from './common.mjs';

export function reacher({ page, wait, press, point, leg, parts }) {
  // Wait for the page to draw `n` more pictures: the hover and the edge look move once a picture.
  const frames = (n = 2) => page.evaluate((k) => new Promise((done) => {
    let left = k;
    const tick = () => (--left <= 0 ? done() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  }), n);

  // Turn the seated head with the cursor at the view's edge until the part is on the open view,
  // clear of the seat's card on the left and of the edges.
  const glance = async (part) => {
    for (let i = 0; i < 60; i++) {
      const s = await page.evaluate((n) => {
        const { voyage, camera } = window.herdrWorld;
        const o = voyage.scene().getObjectByName(n);
        if (!o) return null;
        o.updateWorldMatrix(true, true);
        camera.updateMatrixWorld(true);
        const world = o.getWorldPosition(o.position.clone());
        const c = world.clone().applyMatrix4(camera.matrixWorldInverse);
        const v = world.project(camera);
        const box = document.getElementById('view').getBoundingClientRect();
        const x = box.left + ((v.x + 1) / 2) * box.width;
        const y = box.top + ((1 - v.y) / 2) * box.height;
        const ahead = c.z < 0 && v.z < 1;
        const over = ahead ? document.elementFromPoint(x, y) : null;
        return { x, y, ahead, free: over === document.getElementById('view'), w: box.width, h: box.height, yaw: Math.atan2(c.x, -c.z), pitch: Math.atan2(c.y, Math.hypot(c.x, c.z)) };
      }, part);
      if (!s) return false;
      const inside = s.ahead && s.x > 80 && s.x < s.w - 80 && s.y > 80 && s.y < s.h - 80;
      if (inside && s.free) return true;
      const sideways = !s.ahead || Math.abs(s.yaw) > 0.45 || (inside && !s.free);
      const left = s.yaw < 0 || (inside && !s.free);
      const across = sideways ? (left ? 3 : s.w - 3) : s.w * 0.7;
      const down = s.pitch < -0.25 || (s.ahead && s.y > s.h - 80);
      const up = s.pitch > 0.3 || (s.ahead && s.y < 80);
      const tall = down ? s.h - 3 : up ? 3 : s.h * 0.3;
      await page.mouse.move(across, tall);
      await wait(250);
      await frames(3);
      await page.mouse.move(s.w * 0.6, s.h * 0.45);
      await frames(1);
    }
    return false;
  };

  // The spot on screen where this part's pick is the first struck of all the room's controls, the
  // one furthest from where another control takes over; null when there is none on the open view.
  const clearSpot = (part) => page.evaluate(async ([n, all]) => {
    const { THREE } = await import('/storyboard/rig.js');
    const { voyage, camera } = window.herdrWorld;
    const sc = voyage.scene();
    const objs = all.map((name) => sc.getObjectByName(name)).filter(Boolean);
    const me = sc.getObjectByName(n);
    if (!me) return null;
    const canvas = document.getElementById('view');
    const box = canvas.getBoundingClientRect();
    const c = me.getWorldPosition(new THREE.Vector3()).project(camera);
    if (c.z > 1) return null;
    const cx = box.left + ((c.x + 1) / 2) * box.width;
    const cy = box.top + ((1 - c.y) / 2) * box.height;
    const ray = new THREE.Raycaster();
    const found = [];
    for (let r = 0; r <= 90; r += 3) {
      for (let a = 0; a < (r ? 24 : 1); a++) {
        const x = cx + r * Math.cos((a / 24) * Math.PI * 2);
        const y = cy + r * Math.sin((a / 24) * Math.PI * 2);
        if (document.elementFromPoint(x, y) !== canvas) continue;
        ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, -((y - box.top) / box.height) * 2 + 1), camera);
        let near = null;
        let far = Infinity;
        for (const o of objs) {
          const hit = ray.intersectObject(o, true)[0];
          if (hit && hit.distance < far) { far = hit.distance; near = o; }
        }
        if (near === me) found.push([x, y]);
      }
    }
    if (!found.length) return null;
    const mx = found.reduce((t, p) => t + p[0], 0) / found.length;
    const my = found.reduce((t, p) => t + p[1], 0) / found.length;
    return found.reduce((b, p) => (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? p : b));
  }, [part, parts]);

  // Point at a part from where the owner is, check the room names the control, and work it.
  const reach = async (id, part, { stand = true, must = true } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.04; });
    } else if (!(await glance(part))) {
      console.log(`  ${part}: not brought onto the open view`);
    }
    await wait(300);
    await frames(2);
    let pointing = (await point(part))?.pointing ?? null;
    if (pointing !== id) {
      await frames(3);
      pointing = (await rep(page)).pointing;
    }
    for (let tries = 0; tries < 8 && pointing !== id; tries++) {
      const clear = await clearSpot(part);
      if (!clear) {
        console.log(`  ${part}: no spot where its pick is struck first`);
        break;
      }
      await page.mouse.move(clear[0], clear[1]);
      await wait(200);
      await frames(3);
      pointing = (await rep(page)).pointing;
      if (pointing !== id) console.log(`  ${part}: try ${tries + 1} at ${clear.map(Math.round)} pointed at ${pointing}`);
    }
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    return press(id);
  };

  return { reach, glance, frames };
}
