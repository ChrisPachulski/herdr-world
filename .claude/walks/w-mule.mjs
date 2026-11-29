// The Mule, a cargo hauler with a crew stair and a floor plan of seven areas, walked with held keys
// the way the owner walks it: boarding sets the owner down on the landing just inside the hatch,
// the stair stowed (as it does on every walk-in ship), so first F lowers the stair and the owner
// walks down it out to the deck under the nose; there F stows it and F again lowers it, then up
// the treads and through the hatch to the landing (the hatch lever worked there), the flight deck
// up the port aisle, back across the landing and up the starboard aisle to the co-pilot's seat,
// the crew room, the ladder down to the load station and systems bay (the load seat and the
// hoist, the systems seat), the ladder up again, the neck stair into the spine passage, the drop
// trunk down into pod P1 and up again, the engine bay, and all the way forward to the pilot's
// seat. From the seat the controls are pointed at as the owner would, T takes off, the burn,
// orbit, the dock control flies home, and the owner stands, walks back through the ship and down
// the stair to the deck again. docked(), aboard(), outToDeck(), pointFrom() and helmWindow() are
// also imported by the other Mule walks.
//
//   PORT=<port> UNCAP=1 BERTH=mule node run.mjs "" w-mule.mjs <outdir>
import { legs, rep, route, walkTo, until, key, fps, closePanel, face } from './common.mjs';

const SHIP = 'mule';

// A route as route() walks it, each waypoint walked to in turn, where a waypoint may give its own
// tolerance as a fourth number: a tight one where the feet must be on the landing's 0.1 m strip,
// or in an aisle's mouth, before the next waypoint turns them, since a stride that meets a strip's
// edge nearly head on stops there instead of sliding along it. Also used by w-mule-hull.mjs.
export async function path(page, points, opts = {}) {
  for (const [i, [x, y, z, tol]] of points.entries()) {
    const got = await walkTo(page, [x, y, z], { ...opts, tol: tol ?? opts.tol, label: `${opts.label ?? ''}#${i}` });
    if (!got.ok) return got;
  }
  const r = await rep(page);
  return { ok: true, at: r.feet, where: r.where };
}
// Up the port aisle from the landing to the pilot's stand: along the landing to the aisle's mouth,
// then up it.
export const PORT_AISLE = [[0.4, 0, 8.78, 0.1], [1.05, 0, 8.75, 0.15], [1.05, 0, 9.8], [1.2, 0, 10.55, 0.15]];
// Out of an aisle onto the landing and a step along it inboard: walked straight across from the
// aisle's foot, the feet drifted back up into the starboard aisle and met its inboard edge head on
// (run 20261129-040007-c45f, stopped at x -0.85, z 8.85). The middle of the landing, where the
// shaft's mouth opens off it forward and the crew door aft, is crossed in one straight walk between
// those two inboard points, with no waypoint inside it to turn at.
const OFF_PORT = [[1.0, 0, 8.75, 0.04], [0.6, 0, 8.75, 0.1]];
const OFF_STARBOARD = [[-1.0, 0, 8.75, 0.04], [-0.6, 0, 8.75, 0.1]];
const ACROSS_TO_STARBOARD = [[-0.6, 0, 8.75, 0.1]];

// A ship berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so T has somewhere to fly. The same ship
// berthed by some bridge elsewhere is taken off its berth in this page only, since the space the
// bridges pair it with may hold no session. Nothing is written to the bridge or its keep.
export async function docked(page, ship = SHIP) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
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
        agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: cfg.ship, slot: at,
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
  }, { ship, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, ship);
}

// Seated, the head turns only by dragging the mouse (cabin.js), so it is dragged a little at a time
// until the named part sits well inside the picture, as the owner looks down to a console; no click
// is made. Gives the part's place on screen (null when it never came into view) and the whole drag,
// to turn back by. The same helper as the Anvil's walk.
const drag = (page, [mx, my]) => page.evaluate(([x, y]) => {
  const canvas = window.herdrWorld.renderer.domElement;
  canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  for (let k = 0; k < 4; k += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: x / 4, movementY: y / 4 }));
  window.dispatchEvent(new MouseEvent('mouseup'));
}, [mx, my]);
// Where a part shows on screen, as NDC [x, y, z]: the middle of its meshes' bounds, since some
// controls (the throttle gang, the status screen) sit at the room's origin round placed geometry.
const spotOf = (page, part) => page.evaluate((n) => {
  const { voyage, scene, camera } = window.herdrWorld;
  const o = (voyage.scene() ?? scene).getObjectByName(n);
  if (!o) return null;
  o.updateWorldMatrix(true, true);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const v = o.position.clone();
  o.traverse((m) => {
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const { min, max } = m.geometry.boundingBox;
    for (const c of [min, max]) {
      v.copy(c).applyMatrix4(m.matrixWorld);
      [v.x, v.y, v.z].forEach((u, i) => { lo[i] = Math.min(lo[i], u); hi[i] = Math.max(hi[i], u); });
    }
  });
  if (lo[0] === Infinity) o.getWorldPosition(v);
  else v.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
  const at = [v.x, v.y, v.z];
  v.project(camera);
  return { at, ndc: [v.x, v.y, v.z] };
}, part);
async function headTo(page, wait, part) {
  const moved = [0, 0];
  let ndc = null;
  for (let i = 0; i < 16; i += 1) {
    const spot = await spotOf(page, part);
    if (!spot) return { ndc: null, moved };
    ndc = spot.ndc;
    const behind = ndc[2] > 1;
    if (!behind && Math.abs(ndc[0]) < 0.2 && Math.abs(ndc[1]) < 0.2) return { ndc, moved };
    const [dx, dy] = behind ? [120, 0] : [Math.max(-160, Math.min(160, ndc[0] * 260)), Math.max(-160, Math.min(160, -ndc[1] * 200))];
    await drag(page, [dx, dy]);
    moved[0] += dx;
    moved[1] += dy;
    await wait(250);
  }
  const last = (await spotOf(page, part))?.ndc ?? null;           // held at the head's reach: still in the picture?
  return { ndc: last && last[2] <= 1 && Math.abs(last[0]) < 0.9 && Math.abs(last[1]) < 0.9 ? last : null, moved };
}
// Look to a control from a seat and point the mouse at it as the owner would; the head turns back
// after. Gives where the part is, its place on screen and what the room says is pointed at.
export async function pointFrom(page, wait, where, part) {
  const turned = await headTo(page, wait, part);
  const spot = await spotOf(page, part);
  let screen = null;
  if (turned.ndc && spot) {
    const box = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    screen = [box[0] + ((spot.ndc[0] + 1) / 2) * box[2], box[1] + ((1 - spot.ndc[1]) / 2) * box[3]];
    await page.mouse.move(screen[0], screen[1]);
    await wait(150);
  }
  const pointing = (await where())?.pointing ?? null;
  await drag(page, [-turned.moved[0], -turned.moved[1]]);
  await wait(250);
  return { at: spot?.at ?? null, screen, pointing, moved: turned.moved };
}

// Boarding as the owner does it, with F on the docked ship: the drop sets them down inside, on the
// landing just inside the hatch with the stair stowed (boardingSpot in floorplan.js), or on the
// porch for a ship that still boards outside. Gives where they stood and how far open the stair was.
export async function aboard(page, ship = SHIP) {
  await page.waitForTimeout(2000);
  await page.click('#enter-go').catch(() => {});
  await page.waitForTimeout(800);
  const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), ship);
  const r = await until(page, (x) => x.ship === ship && (x.where === 'room' || x.where === 'porch') && !x.beaming, 150000);
  return { boarded, where: r.where, zone: r.zone, ajar: r.ajar ?? 0, feet: r.feet, timedOut: !!r.timedOut };
}

// From the landing out to the deck under the nose, the owner's way: facing the hatch, F lowers the
// stair (walking up to it facing it may already have it on its way, and F toggles it, so F is
// pressed only when it is not moving), then down through the hatch onto the treads and off the
// foot onto the deck clear of it.
export async function outToDeck(page) {
  const a0 = (await rep(page)).ajar ?? 0;
  await page.waitForTimeout(400);
  const a1 = (await rep(page)).ajar ?? 0;
  if (!(a1 > a0) && a1 < 1) await key(page, 'KeyF');
  const open = await until(page, (r) => (r.ajar ?? 0) > 0.99, 30000);
  if (open.timedOut) return { ok: false, step: 'stair lowered from the landing', ajar: open.ajar };
  const hatch = await route(page, [[0, 0, 10.0]], { tol: 0.3, label: 'out', where: 'porch' });
  if (!hatch.ok) return { ...hatch, step: 'through the hatch' };
  const deck = await route(page, [[0, 0, 10.5], [0, 0, 11.7], [0, 0, 13.0]], { tol: 0.3, label: 'out deck' });
  const r = await rep(page);
  return { ...deck, step: 'down to the deck', ok: !!deck.ok && r.where === 'porch' && Math.abs(r.feet?.[1] ?? 1) < 0.05 && (r.feet?.[2] ?? 0) > 12.5 };
}

// Sitting at the helm opens the latest session's window over the whole view (voyage.js onSit),
// once the seat's session is fetched; the owner puts it away with Esc (hud.js), which leaves them
// seated. It is waited for a moment first, so the Esc is not spent standing up instead.
export async function helmWindow(page) {
  const up = () => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
  let was = false;
  for (let i = 0; i < 12 && !(was = await up()); i += 1) await page.waitForTimeout(250);
  await closePanel(page);
  return { was, down: !(await up()) };
}

const AREAS = ['well', 'cab', 'crew', 'lower', 'spine', 'pod', 'engine'];

export default async ({ page, wait, shot, press, look, where }) => {
  const { leg, sum } = legs(page, SHIP);
  const ctl = async (label, id, want) => {
    await press(id);
    const r = await until(page, (x) => x.zone === want && !x.going, 20000);
    return leg(label, { ok: r.zone === want && !r.timedOut }, want);
  };
  const getUp = async () => {
    for (let i = 0; i < 3 && (await where())?.sitting; i += 1) {
      await page.keyboard.press('Escape');
      await wait(900);
    }
  };
  const ajar = async () => (await where())?.ajar ?? 0;
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  const on = await aboard(page, SHIP);
  console.log('board', JSON.stringify(on));
  await wait(1200);
  await leg(`aboard on the landing, the stair stowed (ajar ${(+on.ajar).toFixed(2)})`, { ok: !on.timedOut && on.where === 'room' && on.ajar < 0.05 }, 'well');
  await shot('mule-0-aboard');

  // Out the way in, to the deck under the nose.
  const out = await outToDeck(page);
  await leg(`out: F lowers the stair, down it through the hatch to the deck under the nose (${out.step})`, out, 'porch');
  await face(page, [0, 1.6, 10.0], null);
  await wait(800);
  await shot('mule-1-porch');

  // On the deck facing the stair: F stows it, and F lowers it again.
  if ((await ajar()) > 0.05) await key(page, 'KeyF');
  await until(page, (r) => (r.ajar ?? 1) < 0.01, 30000);
  await wait(300);
  await leg('on the deck, F stows the crew stair', { ok: (await ajar()) < 0.01 }, 'porch');
  await shot('mule-1-stair-stowed');
  if ((await ajar()) < 0.05) await key(page, 'KeyF');
  await until(page, (r) => (r.ajar ?? 0) > 0.99, 30000);
  await wait(600);
  await leg('the crew stair lowered with F', { ok: (await ajar()) > 0.99 }, 'porch');
  await look([0, 3.0, 9.6]);
  await shot('mule-2-stair-down');
  await leg('up the stair to the hatch', await route(page, [[0, 0, 11.7], [0, 0, 10.3]], { tol: 0.3, label: 'stair' }), 'porch');
  await leg('through the hatch onto the landing', await route(page, [[0, 0, 9.2], [0, 0, 8.9]], { tol: 0.3, label: 'hatch' }), 'well');
  await look([0, 2.0, 9.8], -0.9);
  await shot('mule-3-hatch-from-landing');

  // The hatch lever on the corner post: the stair stows and lowers again.
  await press('mule-hatch');
  await page.waitForFunction(() => (window.herdrWorld.voyage.report().cabin?.ajar ?? 1) < 0.05, null, { timeout: 30000 }).catch(() => {});
  const shut = await ajar();
  await press('mule-hatch');
  await page.waitForFunction(() => (window.herdrWorld.voyage.report().cabin?.ajar ?? 0) > 0.99, null, { timeout: 30000 }).catch(() => {});
  await leg('the hatch lever stows the stair and lowers it again', { ok: shut < 0.05 && (await ajar()) > 0.99 }, 'well');

  // The flight deck: up the port aisle to the pilot's stand, and since nothing is walked behind
  // the seats, back down it, across the landing and up the starboard aisle to the co-pilot's.
  await leg('up the port aisle to the pilot\'s seat', await path(page, PORT_AISLE, { tol: 0.3, label: 'aisle' }), 'cab');
  await leg('back down the port aisle, across the landing and up the starboard aisle to the co-pilot\'s seat', await path(page, [[1.05, 0, 9.8], ...OFF_PORT, ...ACROSS_TO_STARBOARD, [-1.05, 0, 8.75, 0.15], [-1.05, 0, 9.8], [-1.2, 0, 10.55, 0.15]], { tol: 0.3, label: 'cab round' }), 'cab');
  await leg('back down the starboard aisle to the landing', await path(page, [[-1.05, 0, 9.8], ...OFF_STARBOARD, [0, 0, 8.75]], { tol: 0.3, label: 'cab back' }), 'well');
  await look([0, 4.3, 11.9]);
  await shot('mule-4-landing-forward');

  // The crew room.
  await leg('through the door aft into the crew room', await route(page, [[0, 0, 8.2], [0, 0, 7.4]], { tol: 0.3, label: 'door' }), 'crew');
  await look([1.0, 4.3, 7.1]);
  await shot('mule-5-crew-bunks');
  await leg('round the galley and bunks', await route(page, [[-0.1, 0, 6.6], [0.2, 0, 6.0], [0.05, 0, 6.3], [0, 0, 7.4]], { tol: 0.3, label: 'crew round' }), 'crew');
  await leg('to the floor hatch', await route(page, [[-0.2, 0, 7.85]], { tol: 0.25, label: 'to hole' }), 'crew');
  await look([-0.85, 3.5, 7.85], -0.8);
  await shot('mule-5-crew-hole');
  await ctl('down the ladder to the load station', 'mule-ladder-down', 'lower');
  await wait(800);
  await look([0, 2.0, 5.0]);
  await shot('mule-6-lower');
  await fps(page, 'Mule: load station and systems bay (standing)');

  // The load station: sit, work the hoist (pointed at from the seat), watch P2 go down and up.
  await leg('to the load seat', await route(page, [[-0.2, 0, 7.85], [-0.2, 0, 7.3], [0, 0, 7.05]], { tol: 0.25, label: 'to load' }), 'lower');
  await press('mule-seat-load');
  await wait(1500);
  await leg('sat at the load seat', { ok: !!(await where())?.sitting }, 'lower');
  const p2 = () => page.evaluate(() => { let low = null; window.herdrWorld.scene.traverse((o) => { if (o.userData?.mulePod === 'P2') low = o.position.y; }); return low; });
  const p2a = await p2();
  const aimed = await pointFrom(page, wait, where, 'mule-hoist');
  console.log('hoist aim', JSON.stringify(aimed));
  await leg('the hoist lever pointed at from the load seat', { ok: aimed?.pointing === 'mule-hoist' }, 'lower');
  await press('mule-hoist');
  await wait(10500);
  const p2b = await p2();
  await shot('mule-6-hoist-down');
  await leg('the hoist lowered P2 to the deck', { ok: p2a !== null && p2b !== null && p2a - p2b > 1.0 }, 'lower');
  await press('mule-hoist');
  await wait(10500);
  await leg('the hoist raised P2 again', { ok: Math.abs((await p2()) - p2a) < 0.05 }, 'lower');
  await getUp();
  await leg('to the systems seat', await route(page, [[0, 0, 7.55]], { tol: 0.25, label: 'to systems' }), 'lower');
  await press('mule-seat-systems');
  await wait(1500);
  await leg('sat at the systems station', { ok: !!(await where())?.sitting }, 'lower');
  await shot('mule-6-systems-seat');
  await getUp();
  await leg('to the ladder\'s foot', await route(page, [[-0.2, 0, 7.9], [-0.85, 0, 7.9]], { tol: 0.25, label: 'to foot' }), 'lower');
  await ctl('up the ladder to the crew room', 'mule-ladder-up', 'crew');

  // The spine: the neck stair, the passage, the drop trunk into P1 and back, the engine bay.
  await leg('across the crew room to the neck stair', await route(page, [[0, 0, 6.6], [0, 0, 5.65], [0, 0, 5.2]], { tol: 0.3, label: 'neck' }), 'spine');
  await leg('up the neck stair into the spine passage', await route(page, [[0, 0, 4.6], [0, 0, 3.5]], { tol: 0.3, label: 'spine in' }), 'spine');
  await look([0, 5.6, -7]);
  await shot('mule-7-spine');
  await fps(page, 'Mule: spine passage');
  await leg('along the passage to the drop trunk', await route(page, [[0, 0, 1.0], [0.1, 0, 2.35]], { tol: 0.25, label: 'to trunk' }), 'spine');
  await look([0.82, 4.8, 2.35], -0.8);
  await shot('mule-7-trunk');
  await ctl('down the drop trunk into pod P1', 'mule-trunk-down', 'pod');
  await look([1.65, 2.6, 0.6]);
  await shot('mule-8-pod');
  await leg('round the pod', await path(page, [[1.3, 0, 1.45], [1.3, 0, 3.2], [1.65, 0, 3.65], [1.4, 0, 3.2, 0.1], [1.45, 0, 1.5], [1.25, 0, 2.35]], { tol: 0.3, label: 'pod round' }), 'pod');
  await ctl('up the drop trunk to the spine', 'mule-trunk-up', 'spine');
  await leg('aft along the passage to the engine bay', await route(page, [[0, 0, -3], [0, 0, -7.4], [0, 0, -9.1]], { tol: 0.3, label: 'engine' }), 'engine');
  await look([0, 5.6, -10.4]);
  await shot('mule-9-engine');
  await leg('back forward along the passage', await route(page, [[0, 0, -7.4], [0, 0, 3.5], [0, 0, 4.6]], { tol: 0.3, label: 'forward' }), 'spine');
  await leg('down the neck stair to the crew room and the landing', await route(page, [[0, 0, 5.4], [0, 0, 7.0], [0, 0, 8.2], [0, 0, 8.75]], { tol: 0.3, label: 'back' }), 'well');

  // The helm: the seat, the controls pointed at, the flight and home.
  await leg('up the port aisle to the pilot\'s seat', await path(page, PORT_AISLE, { tol: 0.3, label: 'aisle 2' }), 'cab');
  await press('mule-seat');
  await wait(1500);
  await leg('sat at the helm', { ok: !!(await where())?.sitting }, 'cab');
  const sess = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(sess));
  console.log('helm window put away', JSON.stringify(await helmWindow(page)));
  await leg('still seated with the window put away', { ok: !!(await where())?.sitting }, 'cab');
  await wait(800);
  for (const id of ['mule-throttle', 'mule-dock', 'mule-status']) {
    const at = await pointFrom(page, wait, where, id);
    const want = id === 'mule-status' ? 'mule-sessions' : id;
    console.log('aim', id, JSON.stringify(at));
    await leg(`${id} pointed at from the helm`, { ok: at?.pointing === want }, 'cab');
  }
  await page.mouse.move(640, 700);
  await shot('mule-10-helm');
  await fps(page, 'Mule: seated at the helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  await leg('T takes off, the lift thrusters', { ok: lift.phase === 'lift' }, 'cab');
  await wait(3500);
  await shot('mule-10-lift');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 50 }).catch(() => {});
  await wait(4000);
  await shot('mule-10-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('the burn, then orbit', { ok: orbit.phase === 'orbit' }, 'cab');
  await wait(2000);
  await closePanel(page);
  await shot('mule-10-orbit');
  await press('mule-dock');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the dock control, docked', { ok: home.phase === 'docked' }, 'cab');
  await wait(2000);
  await closePanel(page);
  await getUp();
  await leg('stood up from the helm', { ok: !(await where())?.sitting }, 'cab');

  // Out again: back to the landing, down the stair to the deck.
  await leg('back to the landing', await path(page, [[1.05, 0, 9.8], ...OFF_PORT, [0, 0, 8.75]], { tol: 0.3, label: 'out 1' }), 'well');
  if ((await ajar()) < 0.99) await press('mule-hatch');
  await page.waitForFunction(() => (window.herdrWorld.voyage.report().cabin?.ajar ?? 0) > 0.99, null, { timeout: 30000 }).catch(() => {});
  await leg('through the hatch out onto the stair', await route(page, [[0, 0, 10.0]], { tol: 0.3, label: 'down', where: 'porch' }), 'porch');
  await leg('down the stair to the deck under the nose', await route(page, [[0, 0, 10.5], [0, 0, 11.7], [0, 0, 13.0]], { tol: 0.3, label: 'deck' }), 'porch');
  const off = await rep(page);
  await leg('stood on the deck clear of the stair', { ok: off.where === 'porch' && Math.abs(off.feet?.[1] ?? 1) < 0.05 && (off.feet?.[2] ?? 0) > 12.5 }, 'porch');
  await look([0, 2.5, 9.6]);
  await wait(800);
  await shot('mule-11-porch-again');
  console.log('final', JSON.stringify(await rep(page)));
  sum(AREAS);
};
