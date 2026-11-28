// The Arwing, walked with held keys: from the porch off the left bow round to the foot of the
// boarding stand's stair, up it to the tread, the canopy lifted as the owner walks up, through the
// gate onto the padded lip, over the rim into the seat by the grab bar (pointed at on the lip),
// the seat taken (pointed at), and from the seat the status, comm and radar screens, the trigger,
// the boost and the barrel roll; the throttle to take off, the boost out of the hangar, orbit, the
// nav toggle home (each pointed at from the seat), stand up, out over the rim by the canopy rail
// (pointed at from the seat pad), back through the gate, down the stair and off onto the deck. The
// berth is this page's own when no bridge berths an Arwing.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-arwing.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { rep, walkTo, route, until, key, legs, board, face, aim, fps } = await import(pathToFileURL(path.resolve('common.mjs')).href);

// The window over the view closes with Esc. The rig's closePanel reads a fixed-position window as
// shut (offsetParent is null for it), so the check here is the window's hidden flag.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

const SHIP = 'arwing';
const { DECK, STAND, STAIR, LANDING, WALKER_RISE, BLADE } = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/arwing/plan.js')).href);
const BLADE_TIP = BLADE.rows.at(-1)[0];
const MID = (STAIR.z0 + STAIR.z1) / 2;
const FOOT = [STAIR.foot + 0.6, 0, MID];
export const ROUND = [[5.2, 0, 6.0], [FOOT[0], 0, 4.1], FOOT];
export const UP = [[STAIR.foot - 0.1, 0, MID], [(STAIR.foot + STAIR.head) / 2, 0, MID], [STAIR.head - 0.15, 0, MID]];
export const TREAD = [(STAND.gate + STAND.outer) / 2, DECK, MID];
export const LIP = [(STAND.lip + STAND.gate) / 2, DECK, MID];
const DOWN = [[STAIR.head - 0.15, 0, MID], [(STAIR.foot + STAIR.head) / 2, 0, MID], [STAIR.foot + 0.3, 0, MID], FOOT];
const OFF = [5.6, 0, 6.0];
// Every part a cockpit control is worked by (cockpit.js controls).
export const PARTS = ['arwing-climb-in', 'arwing-seat-back', 'arwing-throttle', 'arwing-boost', 'arwing-roll', 'arwing-trigger', 'arwing-nav', 'arwing-status', 'arwing-comm', 'arwing-radar', 'arwing-climb-out'];

// An Arwing berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the throttle has somewhere to fly. An
// Arwing some bridge berths elsewhere is taken off its berth in this page only: the one the
// bridges pair may hold a space with no session, and nothing could take off from it. Nothing is
// written to the bridge or its keep.
export async function docked(page) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local') ?? state?.machines?.[0];
      if (!bay) return;
      bay.online = true;                                       // a fleet with no live source berths nothing
      for (const m of state.machines) for (const w of m.workspaces) if (w.ship === cfg.ship && w.id !== `local${cfg.ship}`) { w.ship = null; w.slot = null; }
      if (bay.workspaces.some((w) => w.id === `local${cfg.ship}`)) return;
      const live = bay.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
      const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
      const at = free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) return;
      bay.workspaces.push({
        id: `local${cfg.ship}`, label: `${cfg.ship} (this page)`, shells: 0, latest: lender?.latest ?? null,
        agents: lender ? lender.agents.map((a) => ({ ...a })) : [{ key: `${bay.id}/trial`, pane: 'trial', name: 'trial', kind: 'claude', title: '', status: 'idle', folder: '~', focused: false, since: Date.now(), approx: false, tab: null, seq: 0, meter: null, dialog: null }], ship: cfg.ship, slot: at,
        system: lender?.system ?? `${cfg.ship} trial`, custom: lender?.custom ?? null,
      });
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          add(state);
          return update.call(value.fleet, state);
        };
      },
    });
  }, { ship: SHIP, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, SHIP);
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  // Wait for the page to draw `n` more pictures: the hover and the edge look move once a picture,
  // and a busy machine may draw only a few a second.
  const frames = (n = 2) => page.evaluate((k) => new Promise((done) => {
    let left = k;
    const tick = () => (--left <= 0 ? done() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  }), n);
  // Point at a part from where the owner is, check the room says it is that control, and work it.
  // The pointer is tried over the middles of the part's meshes on screen, nearest the part's own
  // middle first, until the room's hover names the control.
  // In the seat the head is turned as the owner turns it there: the cursor held at an edge of the
  // view (world/edgelook.js) until the part lies on the open view, clear of the seat's card on the
  // left and of the edges.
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
        // Which way the part lies from the middle of the view, in radians: right and up positive.
        return { x, y, ahead, free: over === document.getElementById('view'), w: box.width, h: box.height, yaw: Math.atan2(c.x, -c.z), pitch: Math.atan2(c.y, Math.hypot(c.x, c.z)) };
      }, part);
      if (!s) return false;
      const inside = s.ahead && s.x > 80 && s.x < s.w - 80 && s.y > 80 && s.y < s.h - 80;
      if (inside && s.free) return true;
      // Hold the cursor at the edge, or the corner, toward the part; a part under the seat's card
      // on the left is brought out by turning further left.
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
  const reach = async (id, part, { stand = true, must = true } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.04; });
    } else {
      const seen = await glance(part);
      if (!seen) console.log(`  ${part}: not brought onto the open view`);
    }
    await wait(300);
    await frames(2);
    let pointing = (await point(part))?.pointing ?? null;
    if (pointing !== id) {
      await frames(3);
      pointing = (await rep(page)).pointing;
    }
    // Where on screen this part's pick is the first struck of all the cockpit's controls (the room
    // takes the nearest hit), on the open view: the roll hat stands over the trigger from the seat,
    // and the seated head's sway moves the little of it left clear, so it is tried a few times.
    for (let tries = 0; tries < 8 && pointing !== id; tries++) {
      const clear = await page.evaluate(async ([n, all]) => {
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
        // The middle of the spots it is struck first at, if it is one of them, else the spot nearest
        // that middle: the one furthest from the edge where another control takes over.
        const mx = found.reduce((t, p) => t + p[0], 0) / found.length;
        const my = found.reduce((t, p) => t + p[1], 0) / found.length;
        return found.reduce((b, p) => (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? p : b));
      }, [part, PARTS]);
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
    if (pointing !== id) {
      const spots = await page.evaluate((n) => {
        const { voyage, scene, camera } = window.herdrWorld;
        const o = (voyage.scene() ?? scene).getObjectByName(n);
        if (!o) return [];
        o.updateWorldMatrix(true, true);
        const out = [];
        const box = document.getElementById('view').getBoundingClientRect();
        o.traverse((mesh) => {
          if (!mesh.isMesh) return;
          mesh.geometry.computeBoundingBox();
          const b = mesh.geometry.boundingBox;
          for (const [u, v, w] of [[0.5, 0.5, 0.5], [0.5, 0.85, 0.5], [0.5, 0.15, 0.5], [0.25, 0.5, 0.5], [0.75, 0.5, 0.5]]) {
            const p = b.min.clone().set(b.min.x + u * (b.max.x - b.min.x), b.min.y + v * (b.max.y - b.min.y), b.min.z + w * (b.max.z - b.min.z));
            p.applyMatrix4(mesh.matrixWorld).project(camera);
            if (p.z > 1 || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98) continue;
            out.push([box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height]);
          }
        });
        return out.slice(0, 40);
      }, part);
      for (const [x, y] of spots) {
        await page.mouse.move(x, y);
        await frames(2);
        pointing = (await rep(page)).pointing;
        if (pointing === id) break;
      }
    }
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    return press(id);
  };
  const rise = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(800);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      await wait(800);
    }
    return rep(page);
  };
  const climb = async (label, area) => {
    const r = await until(page, (x) => !x.going, 20000);
    await wait(400);
    return leg(label, { ok: !r.timedOut }, area);
  };
  const reseat = async () => {
    await closePanel(page);
    await wait(300);
    if (!(await rep(page)).sitting) {
      await press('arwing-seat');
      await wait(1800);
    }
    return rep(page);
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // The ship boards the owner on the padded lip over the nose's shoulder, canopy down: F raises
  // the canopy, and the walk goes out through the gate and down the stair to the deck, then round
  // to stand off the left bow, where the hull's solid edges are tried.
  await leg('on board, on the padded lip (the way in)', { ok: true }, 'sill');
  await face(page, [0, 2.6 + WALKER_RISE, 0.6], -0.3);
  await wait(800);
  await shot('arwing-1-lip');
  await key(page, 'KeyF');
  const raised = await until(page, (r) => r.ajar >= 0.99, 10000);
  await leg(`F raises the canopy and opens the gate (${raised.ajar})`, { ok: raised.ajar >= 0.99 });
  await leg('out through the gate onto the tread', await walkTo(page, TREAD, { label: 'out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the boarding stair to the deck', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
  await leg('off the stair onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  await leg('round to stand off the left bow', await route(page, [[6.9, 0, 5.0], [6.9, 0, 12.0], [3.6, 0, 13.0]], { label: 'bow', tol: 0.4 }), 'porch');
  await face(page, [0.2, 2.9 + WALKER_RISE, 1.0], null);
  await wait(800);
  await shot('arwing-1-porch');

  // The hull is solid where it is drawn: walking at the left blade's fore point from the porch
  // stops short of it, and so does walking in under the left wing from outboard of the stair.
  const stopped = async (label, target, check) => {
    const got = await walkTo(page, target, { label, tol: 0.2, timeout: 9000 });
    const r = await rep(page);
    const ok = !got.ok && check(r.feet ?? [0, 0, 0]);
    await leg(`${label}: stopped at ${(r.feet ?? []).map((v) => v.toFixed(2)).join(', ')}`, { ok }, 'porch');
  };
  await stopped('into the left blade from ahead', [2.3, 0, 3.0], ([x, , z]) => z > BLADE_TIP && Math.abs(x - 2.3) < 1.5);
  await walkTo(page, [FOOT[0], 0, 4.2], { label: 'outboard', tol: 0.35 });
  await walkTo(page, [FOOT[0], 0, 1.0], { label: 'abeam', tol: 0.35 });
  await stopped('in under the left wing', [5.0, 0, -1.2], ([x, , z]) => x > 6.4 || z > -0.4);
  await walkTo(page, [FOOT[0], 0, 4.2], { label: 'back out', tol: 0.35 });

  // Round to the stair's foot and up it to the tread; the canopy lifts as the owner walks up.
  await leg('round to the foot of the boarding stair', await route(page, ROUND, { label: 'foot', tol: 0.35 }), 'porch');
  await leg('up the boarding stair to the tread', await route(page, UP, { label: 'stair', tol: 0.3 }), 'porch');
  await walkTo(page, TREAD, { label: 'tread', tol: 0.2 });
  const top = await rep(page);
  await leg(`on the tread at the stand's height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - DECK) < 0.1 });
  await face(page, [0, DECK + 0.4, MID], 0);
  let open = await until(page, (r) => r.ajar >= 0.99, 6000);
  if (open.ajar < 0.99) {
    await key(page, 'KeyF');
    open = await until(page, (r) => r.ajar >= 0.99, 8000);
  }
  await leg(`the canopy lifts and the gate opens (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await face(page, [0, DECK + 0.4, MID], 0);
  await wait(900);
  await shot('arwing-2-stand-canopy-up');

  // Through the gate onto the lip, then over the rim into the seat.
  await leg('through the gate onto the padded lip', await walkTo(page, LIP, { label: 'in', tol: 0.2 }), 'sill');
  await face(page, [0, 2.6 + WALKER_RISE, 0.6], -0.3);
  await wait(800);
  await shot('arwing-3-lip-cockpit');
  await fps(page, 'Arwing: on the lip over the open cockpit');
  await reach('arwing-climb-in', 'arwing-climb-in');
  await climb('over the rim into the seat by the grab bar', 'seat');
  await reach('arwing-seat', 'arwing-seat-back');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat in the seat (${seated.sitting})`, { ok: seated.sitting === 'arwing-seat' });
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  await wait(900);
  await shot('arwing-4-seat');
  await fps(page, 'Arwing: seated, canopy down');

  // From the seat: each control pointed at where it is drawn.
  await reach('arwing-status', 'arwing-status', { stand: false });
  await wait(900);
  await reseat();
  await reach('arwing-comm', 'arwing-comm', { stand: false });
  await wait(900);
  await reseat();
  await reach('arwing-radar', 'arwing-radar', { stand: false });
  await wait(1500);
  const scan = await page.evaluate(() => window.herdrWorld.voyage.report().view);
  console.log('radar view', JSON.stringify(scan));
  const back = await reseat();
  await leg(`in the seat after the screens (${back.sitting}, ${back.vmode})`, { ok: back.sitting === 'arwing-seat' });
  await reach('arwing-fire', 'arwing-trigger', { stand: false });
  await wait(700);
  await reach('arwing-roll', 'arwing-roll', { stand: false });
  await wait(1300);
  await reach('arwing-boost', 'arwing-boost', { stand: false });
  await wait(900);
  const still = await reseat();
  await leg(`still seated after the trigger, the roll and the boost (${still.sitting})`, { ok: still.sitting === 'arwing-seat' });

  // The throttle: take off, the boost out of the hangar, orbit; the nav toggle home.
  await reach('arwing-throttle', 'arwing-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await glance('arwing-status');
  await wait(2000);
  await shot('arwing-5-run');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the run to the planet, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('arwing-6-orbit');
  await reach('arwing-nav', 'arwing-nav', { stand: false });
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav toggle, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the seat', { ok: !stood.sitting });

  // Out over the rim, back through the gate, down the stair.
  await reach('arwing-climb-out', 'arwing-climb-out');
  await climb('out over the rim onto the lip by the canopy rail', 'sill');
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg('out through the gate onto the tread', await walkTo(page, TREAD, { label: 'out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the boarding stair', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
  await leg('off the stair onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  const last = await rep(page);
  await leg(`on the deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['sill', 'seat']);
};
