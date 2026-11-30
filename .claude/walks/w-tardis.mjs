// The TARDIS on the merged branch, walked with held keys: from the porch through the police
// box's doors onto the landing, down the ramp to the platform, round the console, down the back
// steps into the pit, round to the stair under the grating and down it, round the space below
// and back up; then the way into the corridors, which is hidden in the wall across from the doors
// and found by walking into it, and out along them: the west corridor to the wardrobe, the west loop and
// the stair at the end of its spur, the south corridor to the zero room and down its spur, the
// east loop, the east corridor and its spur, the library and its gallery stair, the pool deck,
// and all the way back to the console. Every control is worked once, in the zone it stands in;
// the dematerialisation lever and the handbrake are pointed at from the helm and worked with F,
// as the owner works them. T is not used: the TARDIS takes off from its lever. Then home, and
// back up the ramp and out through the doors.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-tardis.mjs <outdir>
//
// Boarding sets the owner down just inside the doors (contract.md, "Walking in"), so the walk
// first steps out to the porch and back in through the doorway. The lever flies only for a space
// with sessions: ready() gives this page alone a TARDIS whose space has some (see below).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, polar, legs, fps, closePanel, face, aim } from './common.mjs';

// The console room's measures, read from the plan of the worktree the bridge serves (run.mjs sets
// LANE), so the walk follows the layout as it changes. plan.js imports nothing.
const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const { PIT, STAIR, LANDING, CLIMB, LADDER: { a: LADDER }, PERCH: { y: PERCH }, GALLERY: { end: GALLERY_END }, WELL, STRUTS, STEPS, SEAT, HEAD: RAMP_HEAD, DOORS_Z, WALL, MOUTH, HALLS, HUB, CORRIDOR, UPPER, CLOSETS, LIBRARY, SHELFSTAIR, POOL, CLEAR, laid } = PLAN;
const R = (CLIMB.r0 + CLIMB.r1) / 2;                // the middle of the landing over the ladder, the stair and the gallery
// Round the pit outside the struts, halfway between their girth and the well's head.
const ROUND = (STRUTS[0].r + STRUTS[0].girth + WELL.head + 0.35) / 2;
const BY = (WELL.head + WELL.foot) / 2 - 0.4;       // round the space below, between the roots and the stores
const HELM = SEAT.eye[2];
const P = (x, z, y = 0) => [x, y, z];
const arc = (a0, a1, r, step = 0.3) => {
  const out = [];
  const n = Math.ceil(Math.abs(a1 - a0) / step);
  for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r));
  return out;
};
// Round a centre [cx, cz] at radius r from bearing a0 to a1.
const about = (c, a0, a1, r, step = 0.35) => arc(a0, a1, r, step).map(([x, , z]) => [c[0] + x, 0, c[1] + z]);

// A point of the corridors' first layout, where plan.js's `laid` stands it now.
const L = (x, z) => P(...laid(x, z));
// The stair at the end of the west spur (plan.js UPPER): up toward -x and -z, the landing turning right.
const SPUR = HALLS.westSpur[2];
const UP = UPPER.u;
const ON = UPPER.on;
const stairAt = (d, side = 0) => [SPUR[0] + UP[0] * d + ON[0] * side, 0, SPUR[1] + UP[1] * d + ON[1] * side];
const TURN = 6.15 + CORRIDOR.radius + 0.05;         // where the stair's landing turns
const WARDROBE = PLAN.WARDROBE.at;
const ZERO = PLAN.ZERO.at;
// Round the wardrobe between its stair and its clothes.
const DRESS = (PLAN.WARDROBE.stair + 0.45 + PLAN.WARDROBE.rail - 0.41 - CLEAR) / 2;
const wardrobeDoor = P(HALLS.west.at(-1)[0] + 0.4, HALLS.west.at(-1)[1]);   // in the west corridor, before the wardrobe's doorway
const zeroDoor = P(ZERO[0], ZERO[1] + PLAN.ZERO.r - 0.15);
// Points of the library and the pool, from their middles.
const lib = (x, z) => P(LIBRARY.at[0] + x, LIBRARY.at[1] + z);
const pool = (x, z) => P(POOL.at[0] + x, POOL.at[1] + z);
const libraryDoor = P(HALLS.east.at(-1)[0] - 0.4, HALLS.east.at(-1)[1]);     // in the east corridor, before the library's doorway
const archZ = LIBRARY.at[1] - LIBRARY.half[1];      // the arch between the library and the pool
// The library's stair, up its walkable band's middle from its foot to its head, and the gallery it comes onto.
const stairZ = SHELFSTAIR.at[1] - 0.03;
const galleryX = LIBRARY.at[0] - LIBRARY.half[0] + (LIBRARY.deep + 0.05 + LIBRARY.ledge - 0.06) / 2;
// The south spur to the cloister room's door: a point along it from the bend.
const spurAt = (d) => {
  const [a, b] = HALLS.southSpur;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return P(a[0] + ((b[0] - a[0]) / l) * d, a[1] + ((b[1] - a[1]) / l) * d);
};
const SPUR_LONG = Math.hypot(HALLS.southSpur[1][0] - HALLS.southSpur[0][0], HALLS.southSpur[1][1] - HALLS.southSpur[0][1]);
// The hidden leaf over the way into the corridors, as the page has it: shut or open, in its
// place or not, and whether the corridor behind it is drawn.
const leafNow = (page) => page.evaluate(() => {
  const scene = window.herdrWorld.voyage.scene();
  const leaf = scene.getObjectByName('tardis-mouth-leaf');
  return { there: !!leaf, shown: !!leaf?.visible, moved: leaf ? Number(leaf.position.length().toFixed(3)) : null, corridor: !!scene.getObjectByName('zone:hall')?.visible };
});

// A TARDIS that can fly, in this page only, before it loads. If no bridge berths one, one is
// berthed on this machine's bay as walk-with-berth.mjs does; if one is berthed with a space that
// has no sessions (the lever then does nothing), the sessions of a live space (BERTH_FROM, else the
// first with sessions) are lent to it. Nothing reaches the bridge or the keep. One init script
// does both, since a second one wrapping window.herdrWorld would undo the first.
export async function ready(page, wait, { from = process.env.BERTH_FROM || '' } = {}) {
  await page.addInitScript((cfg) => {
    const fill = (state) => {
      const all = state?.machines ?? [];
      const live = all.flatMap((m) => m.workspaces).filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.system === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const held = all.flatMap((m) => m.workspaces).find((w) => w.ship === 'tardis');
      if (held) {
        if (!held.agents.length && lender) {
          held.agents = lender.agents.map((a) => ({ ...a }));
          held.latest = lender.latest ?? null;
        }
        return;
      }
      const bay = all.find((m) => m.id === state.host) ?? all.find((m) => m.source === 'local');
      if (!bay) return;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const at = [...Array(bay.berths).keys()].find((s) => !used.has(s));
      if (at === undefined) return;
      bay.workspaces.push({ id: 'localtardis', label: 'tardis (this page)', shells: 0, latest: lender?.latest ?? null, agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: 'tardis', slot: at, system: lender?.system ?? 'tardis trial', custom: lender?.custom ?? null });
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          fill(state);
          return update.call(value.fleet, state);
        };
      },
    });
  }, { from });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'tardis' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(1500);
  const s = await page.evaluate(() => {
    const e = window.herdrWorld.sorties.list().find((x) => x.id === 'tardis' && x.state === 'docked');
    return { key: e.key, machine: typeof e.machine === 'string' ? e.machine : e.machine?.id ?? null };
  });
  console.log('a TARDIS to fly in this page', JSON.stringify(s));
  return s;
}

// Put away a session's window a control opened (the monitor's rows, the keyboard's reply box):
// Esc backs out of it without leaving the ship, and is pressed only while one is open, since Esc
// with nothing open gets the owner out. Nothing typed is ever sent.
export async function shut(page) {
  await closePanel(page);
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
    if (!open) return;
    await page.evaluate(() => document.activeElement?.blur?.());
    await key(page, 'Escape');
    await page.waitForTimeout(300);
  }
}

// Board as the owner does, F on the box: a dip to dark and the feet just inside the doors.
export async function boardIn(page, wait) {
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const boarded = await page.evaluate(() => window.herdrWorld.voyage.drop('tardis'));
  const stood = await until(page, (r) => r.where === 'room' || r.where === 'porch', 60000);
  return { boarded, where: stood.where, feet: stood.feet };
}

export default async ({ page, wait, shot, press, point, evalIn }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await ready(page, wait);

  const { leg, sum } = legs(page, 'tardis');
  // Every control of the room, by the zone its part is drawn in (console when no part is found).
  let byZone = null;
  const zoneOf = () => evalIn(() => {
    const sc = window.herdrWorld.voyage.scene();
    return import('/world/ships/tardis.js').then(({ default: spec }) => {
      const out = {};
      for (const c of spec.interior.controls) {
        let o = sc.getObjectByName(c.part);
        while (o && !(o.name || '').startsWith('zone:')) o = o.parent;
        const z = o ? o.name.slice(5) : 'console';
        (out[z] ??= []).push(c.id);
      }
      return out;
    });
  });
  const worked = new Set();
  const workZone = async (zone, skip = []) => {
    const ids = (byZone[zone] ?? []).filter((id) => !skip.includes(id) && !worked.has(id));
    const missed = [];
    for (const id of ids) {
      const ok = await press(id);
      if (ok) worked.add(id); else missed.push(id);
      await wait(120);
      await shut(page);
    }
    await wait(900);
    await shut(page);  // a reply box the typewriter opened, never sent
    console.log(`  worked ${ids.length - missed.length} of ${ids.length} controls in ${zone}${missed.length ? ` (missed ${missed.join(', ')})` : ''}`);
    return leg(`worked every control in ${zone}`, { ok: missed.length === 0 });
  };
  // Point at a part from where the feet stand and work it with F, as the owner would.
  const pointAndWork = async (part, id) => {
    await aim(page, part);
    await wait(300);
    const got = await point(part);
    console.log(`  point ${part}: ${JSON.stringify(got)}`);
    if (got?.pointing !== id) return false;
    await key(page, 'KeyF');
    worked.add(id);
    return true;
  };

  const boarded = await boardIn(page, wait);
  console.log('board', JSON.stringify(boarded));
  await leg('boarded: set down just inside the doors', { ok: boarded.boarded !== false && boarded.where === 'room' }, 'console');
  await leg('out through the doors to the porch', await walkTo(page, P(0.52, 12), { label: 'first out', where: 'porch' }), 'porch');
  await leg('a few steps off the box', await walkTo(page, P(0.52, 5.6), { label: 'porch' }), 'porch');
  await face(page, [0, 3.0, 0], 0.1);
  await wait(800);
  await shot('tardis-1-porch');
  // In well off the doorway's middle, square on: the way up to the sill draws the feet in to where
  // the floor inside is, between the open leaves. (Once the feet were let onto the sill 0.52 m
  // off the middle and no further.)
  await leg('to one side of the doorway', await walkTo(page, P(0.7, 3.4), { label: 'aside' }), 'porch');
  await leg('through the doors onto the landing, from 0.7 m off the doorway\'s middle', await walkTo(page, P(0.7, 0.3), { label: 'in', where: 'room' }), 'console');
  await wait(1200);
  byZone = await zoneOf();
  console.log('controls by zone', JSON.stringify(Object.fromEntries(Object.entries(byZone).map(([z, l]) => [z, l.length]))));
  await leg('across the landing to the coat stand', await walkTo(page, P(0.55, RAMP_HEAD + 0.45, LANDING), { label: 'landing' }), 'console');
  // The stair at the doors' end up to the gallery, the gallery to the wall ladder, the ladder down
  // to the pit and up again (each end pointed at and worked with F), then the stair back down.
  const climb = async (part, id, test) => {
    await aim(page, part);
    await wait(400);
    const got = await point(part);
    console.log(`  point ${part}: ${JSON.stringify(got)}`);
    if (got?.pointing === id) { await key(page, 'KeyF'); worked.add(id); }
    const r = await until(page, test, 15000);
    return { ok: got?.pointing === id && !r.timedOut, at: r.feet };
  };
  // The stair climbs from its landing over the ladder, deep in on the left, back toward the doors
  // to the gallery over the doors' end (design.md 3a): seen overhead at the upper left from here.
  await leg('across the landing to the ramp head', await route(page, [P(-0.8, RAMP_HEAD + 0.3, LANDING), P(0, RAMP_HEAD + 0.3, LANDING)], { label: 'landing', tol: 0.3 }), 'console');
  await face(page, [-3.2, 2.6, 2.0], 0.05);
  await wait(800);
  await shot('tardis-1a-stair-overhead');
  await leg('down the ramp onto the platform', await route(page, [P(0, RAMP_HEAD - 0.2), P(0, PLAN.FOOT - 0.1), P(0, HELM + 0.6)], { label: 'ramp' }), 'console');
  await face(page, [0, 2.5, -4], 0.05);
  await wait(800);
  await shot('tardis-2-platform');
  await fps(page, 'TARDIS: console room, the platform looking past the rotor');
  await leg('round the console by its left side', await route(page, arc(0, -Math.PI, 2.0), { label: 'round' }), 'console');
  // Down the back steps, then clear of the cut beside them, between their foot and the wall,
  // before turning round the pit.
  const below = [P(0, STEPS.bottom - 0.3), P(-(STEPS.half + 0.55), STEPS.bottom - 0.58)];
  await leg('down the back steps into the pit', await route(page, [P(0, STEPS.top + 0.6), ...below], { label: 'steps' }), 'console');
  // The well's cut reaches to WELL.head + 0.12 and the pit a little past it: the stair's head is
  // come at round the pit's outer edge.
  const HEAD = [polar(3.85, WELL.head + 0.25), polar(3.96, WELL.head + 0.63), polar(STAIR, WELL.head + 0.55), polar(STAIR, WELL.head + 0.25)];
  await leg('round the pit to the head of the stair down', await route(page, [...arc(3.5, 3.85, ROUND), ...HEAD], { label: 'pit', tol: 0.25 }), 'console');
  await leg('down the stair under the grating', await route(page, [polar(STAIR, WELL.head - 0.6), polar(STAIR, (WELL.head + WELL.foot) / 2), polar(STAIR, WELL.foot - 0.4)], { label: 'down', tol: 0.3 }), 'under');
  // Off the stair's foot to one side, clear of the well's cut, and round the far way.
  await leg('round the space below the grating', await route(page, [polar(STAIR - 0.6, WELL.foot - 0.3), ...arc(STAIR - 0.45, STAIR - 5.8, BY)], { label: 'under' }), 'under');
  await face(page, [0, -3.0, 0], 0.15);
  await wait(700);
  await shot('tardis-3-under');
  await workZone('under');
  await leg('back to the stair foot', await route(page, [polar(STAIR + 0.6, WELL.foot - 0.3), polar(STAIR, WELL.foot - 0.4)], { label: 'foot' }), 'under');
  await leg('up the stair to the pit', await route(page, [polar(STAIR, (WELL.head + WELL.foot) / 2), polar(STAIR, WELL.head - 0.6), polar(STAIR, WELL.head + 0.25)], { label: 'up', tol: 0.25 }), 'console');
  // On round the pit past the well's head to the ladder's foot, up it to the stair's landing, up
  // the stair to the gallery over the doors' end, and back down the same way.
  const stair = [CLIMB.foot + 0.06, (2 * CLIMB.foot + CLIMB.head) / 3, (CLIMB.foot + 2 * CLIMB.head) / 3, CLIMB.head - 0.05].map((a) => polar(a, R));
  const ladderFoot = polar(LADDER, PLAN.LADDER.foot);
  await leg('round the pit to the ladder foot', await route(page, [polar(STAIR + 0.18, WELL.head + 0.3), polar(LADDER - 0.12, 5.3), ladderFoot], { label: 'to ladder', tol: 0.25 }), 'console');
  await leg('up the ladder to the stair landing', await climb('tardis-ladder-foot', 'ladder-up', (r) => Math.abs(r.feet[1] - PERCH) < 0.05), 'console');
  await leg('up the stair to the gallery', await route(page, [polar(LADDER + 0.15, R), ...stair, polar(CLIMB.head + 0.12, R), polar(GALLERY_END - 0.1, R)], { label: 'stair', tol: 0.3 }), 'console');
  await face(page, [0, 0.5, 0], 0);
  await wait(800);
  await shot('tardis-1b-gallery');
  await leg('back down the stair to the ladder head', await route(page, [polar(CLIMB.head + 0.12, R), ...stair.slice().reverse(), polar(LADDER + 0.12, R)], { label: 'down', tol: 0.3 }), 'console');
  await leg('down the ladder to the pit', await climb('tardis-ladder-head', 'ladder-down', (r) => Math.abs(r.feet[1] - PIT) < 0.05), 'console');
  await leg('back round the pit to the well head', await route(page, [polar(LADDER - 0.12, 5.3), polar(STAIR + 0.18, WELL.head + 0.3), polar(STAIR, WELL.head + 0.25)], { label: 'from ladder', tol: 0.25 }), 'console');
  await leg('round the pit to behind the back steps', await route(page, [polar(STAIR, WELL.head + 0.55), ...HEAD.slice(0, 2).reverse(), ...arc(3.85, 3.5, ROUND), ...below.slice().reverse()], { label: 'pit back', tol: 0.25 }), 'console');

  // The way into the corridors is hidden in the wall across from the doors. From the foot of the
  // back steps it is wall: the leaf in its place, nothing behind it drawn. Standing before it does
  // nothing; a walk into it is held a moment, and then it gives and the feet are through.
  await face(page, [0, PIT + 1.5, -WALL], null);
  await wait(1500);
  const shutAt = await leafNow(page);
  console.log('  the wall before it is walked into', JSON.stringify(shutAt));
  await shot('tardis-3a-hidden-wall');
  await leg('the way into the corridors is hidden: the leaf in the wall\'s place, no corridor drawn', { ok: shutAt.there && shutAt.shown && shutAt.moved === 0 && !shutAt.corridor }, 'console');
  const started = Date.now();
  const into = await walkTo(page, P(0, -(WALL + MOUTH.deep + 2.5)), { label: 'into the wall', tol: 0.3 });
  console.log(`  walked into the wall and through in ${((Date.now() - started) / 1000).toFixed(1)} s`, JSON.stringify(await leafNow(page)));
  await leg('found the hidden way by walking into the wall, and through', into, 'hall');
  await shot('tardis-3b-through');

  // The corridors, at the pit's level.
  await leg('down the long corridor to the hub', await route(page, [P(0, (HALLS.hall[0][1] + HUB[1]) / 2), P(0, HUB[1] + 3), P(0, HUB[1] + 0.2)], { label: 'hall' }), 'hall');
  const behind = await leafNow(page);
  await leg('the leaf shut again behind the owner', { ok: behind.shown && behind.moved === 0 });
  await workZone('hall');
  await leg('into the west corridor', await route(page, [L(-1.4, -16.4), L(-5, -17.6), L(-10, -20)], { label: 'west' }), 'west');
  await workZone('west');
  await leg('on to the wardrobe door', await route(page, [L(-14, -20), wardrobeDoor], { label: 'west on' }), 'west');
  await leg('into the wardrobe', await walkTo(page, P(WARDROBE[0] + DRESS, WARDROBE[1]), { label: 'wardrobe' }), 'wardrobe');
  await leg('round the wardrobe to the mirror and the rail', await route(page, about(WARDROBE, Math.PI / 2, 3.9, DRESS), { label: 'wardrobe round' }), 'wardrobe');
  await workZone('wardrobe');
  await leg('back out of the wardrobe', await route(page, [...about(WARDROBE, 3.9, Math.PI / 2, DRESS), wardrobeDoor, L(-14, -20)], { label: 'wardrobe out' }), 'west');
  await leg('down the west loop', await route(page, [L(-14, -21), L(-14, -27)], { label: 'loop west' }), 'loopWest');
  await workZone('loopWest');
  await leg('along the west spur to the stair', await route(page, [L(-21, -29), P(SPUR[0], SPUR[1])], { label: 'spur' }), 'loopWest');
  await leg('up the stair to the landing', await route(page, [stairAt(1.6), stairAt(4.0), stairAt(6.4), stairAt(TURN, 2.4)], { label: 'stair up', tol: 0.35 }), 'loopWest');
  // Back onto the stair's head from the landing, and down its middle.
  await leg('back down the stair', await route(page, [stairAt(TURN - 1.2, 0), stairAt(5.0, 0), stairAt(3.0, 0)], { label: 'stair down', tol: 0.3 }), 'loopWest');
  await leg('back along the spur', await route(page, [stairAt(1.6), P(SPUR[0], SPUR[1]), L(-21, -29), L(-14, -27)], { label: 'spur back', tol: 0.35 }), 'loopWest');
  await leg('round the west loop to the south corridor', await route(page, [L(-9, -32), L(-1.2, -33.8), L(0, -34.4)], { label: 'loop west on' }), 'south');
  await workZone('south');
  await leg('down the south corridor to the zero room', await route(page, [L(0, -36), zeroDoor, P(ZERO[0], ZERO[1] + 3.2)], { label: 'south' }), 'zero');
  await leg('round the zero room', await route(page, [[2.6, 1.5], [2.9, -1.5], [1.2, -3.1], [2.9, -1.5], [2.6, 1.5], [0, 3.2]].map(([x, z]) => P(ZERO[0] + x, ZERO[1] + z)), { label: 'zero' }), 'zero');
  await workZone('zero');
  await leg('back up to the south corridor', await route(page, [zeroDoor, L(0, -37)], { label: 'zero out' }), 'south');
  // Up to the far crossing, out along the east loop to its bend, and down the spur to the cloister
  // room's door and back.
  await leg('to the east loop\'s bend', await route(page, [L(0, -34.6), L(1.2, -33.8), L(9, -32)], { label: 'to bend' }), 'loopEast');
  await leg('down the south spur to the cloister room\'s door', await route(page, [spurAt(SPUR_LONG * 0.5), spurAt(SPUR_LONG - 1.6)], { label: 'south spur' }), 'south');
  await leg('back up the spur', await route(page, [spurAt(SPUR_LONG * 0.5), L(9, -32)], { label: 'south spur back' }), 'loopEast');
  await leg('round the east loop', await route(page, [L(14, -27), L(14, -21)], { label: 'loop east' }), 'loopEast');
  await workZone('loopEast');
  await leg('into the east corridor and up its spur', await route(page, [L(14, -20), L(10, -20), L(12, -14), L(17, -11)], { label: 'east spur' }), 'east');
  await workZone('east');
  await leg('back down the spur and on to the library door', await route(page, [L(12, -14), L(10, -20), L(14, -20), libraryDoor], { label: 'east' }), 'east');
  await leg('into the library', await walkTo(page, lib(-6, 4), { label: 'library' }), 'library');
  await leg('between the table and the shelves', await route(page, [lib(-2.5, 0.4), lib(0.1, -0.2)], { label: 'library in' }), 'library');
  await workZone('library');
  // Down the aisle between the stacks, along the south wall past the first bookcase's end to the
  // stair's foot, up the stair to the west gallery and along it.
  await leg('up the gallery stair', await route(page, [lib(0.1, -4.6), P(SHELFSTAIR.foot + 0.9, stairZ), P(SHELFSTAIR.foot - 0.6, stairZ), P(SHELFSTAIR.head + 0.5, stairZ), P(galleryX, stairZ), P(galleryX, LIBRARY.at[1])], { label: 'gallery', tol: 0.3 }), 'library');
  await leg('back down the gallery stair', await route(page, [P(galleryX, stairZ), P(SHELFSTAIR.head + 0.5, stairZ), P(SHELFSTAIR.foot - 0.6, stairZ), P(SHELFSTAIR.foot + 0.9, stairZ), lib(0.1, -4.6)], { label: 'gallery down', tol: 0.3 }), 'library');
  await leg('through to the pool', await route(page, [P(LIBRARY.at[0], archZ + 0.6), pool(0, POOL.half[1] - 1.9)], { label: 'pool' }), 'pool');
  await leg('along the pool deck', await route(page, [pool(-4, POOL.half[1] - 1.9), pool(4, POOL.half[1] - 1.9), pool(0, POOL.half[1] - 1.9)], { label: 'pool deck' }), 'pool');
  await workZone('pool');
  await leg('back through the library', await route(page, [P(LIBRARY.at[0], archZ + 0.6), lib(0.1, -4.6), lib(0.1, -0.2), lib(-2.5, 0.4), lib(-6, 4), libraryDoor], { label: 'library out' }), 'east');
  await leg('back along the east corridor', await route(page, [L(14, -20), L(10, -20), L(5, -17.6), L(1.4, -16.4), P(0, HUB[1] + 0.2)], { label: 'east back' }), 'hall');
  // Back down the long corridor: the leaf opens ahead of the owner, and the way through it brings
  // them out before the foot of the back steps.
  await leg('down the corridor to the console room', await route(page, [P(0, (HALLS.hall[0][1] + HUB[1]) / 2), P(0, -(WALL + 1.5)), P(0, STEPS.bottom - 0.25)], { label: 'hall back' }), 'console');
  await leg('up the back steps onto the platform', await route(page, [P(0, STEPS.bottom + 0.2), P(0, STEPS.top + 0.6)], { label: 'steps up' }), 'console');
  await wait(1800);
  const hidden = await leafNow(page);
  console.log('  the wall once the owner is back on the platform', JSON.stringify(hidden));
  await leg('the way shut and hidden again: the leaf back in the wall\'s place, no corridor drawn', { ok: hidden.shown && hidden.moved === 0 && !hidden.corridor });
  await leg('round the console\'s left side to the helm', await route(page, [...arc(-Math.PI, -0.3, 2.0), P(0, HELM)], { label: 'to helm' }), 'console');

  // At the helm: every control but the lever, the handbrake and the scanner, then the coat on
  // the landing's stand was reached from the helm's zone too.
  await face(page, [0, 1.1, 0], null);
  await workZone('console', ['flight', 'handbrake', 'scanner', 'ladder-up', 'ladder-down']);
  await walkTo(page, P(0, HELM), { label: 'helm', tol: 0.2 });
  const lever = await pointAndWork('tardis-flight', 'flight');
  await leg('pointed at the dematerialisation lever and worked it', { ok: lever });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'vortex', 30000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'vortex', null, { timeout: 120000, polling: 50 });
  await wait(1200);
  await shot('tardis-4-vortex');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('take off from the lever, the vortex, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2000);
  await shut(page);
  const scan = await press('scanner');
  if (scan) worked.add('scanner');
  await wait(2500);
  await shot('tardis-5-scanner-orbit');
  await key(page, 'KeyV');  // back inside from the scanner's view
  await wait(600);
  console.log('view after the scanner', (await rep(page)).view);
  await shut(page);
  await wait(800);
  await walkTo(page, P(0, HELM), { label: 'helm again', tol: 0.2 });
  const brake = await pointAndWork('tardis-handbrake', 'handbrake');
  await leg('pointed at the handbrake and worked it', { ok: brake });
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the handbrake, docked', { ok: docked.phase === 'docked' });
  await wait(1500);
  await shut(page);
  const total = Object.values(byZone).flat().length;
  await leg(`every control worked once (${worked.size} of ${total})`, { ok: worked.size === total });

  // Back out the way in.
  await leg('to the foot of the ramp', await route(page, [P(0, HELM + 0.6), P(0, PLAN.FOOT - 0.1)], { label: 'out' }), 'console');
  await leg('up the ramp to the landing', await route(page, [P(0, RAMP_HEAD - 0.2), P(0.26, RAMP_HEAD + 0.45), P(0.26, DOORS_Z - 0.4)], { label: 'ramp up' }), 'console');
  await wait(1800);  // the doors swing open as the owner stands facing them (cabin.js doorsFollow)
  await leg('out through the doors to the porch', await walkTo(page, P(0.26, 12), { label: 'doors', where: 'porch' }), 'porch');
  await leg('away from the box', await walkTo(page, P(0.52, 5.6), { label: 'off' }), 'porch');
  await face(page, [0, 4.2, 0], 0.1);  // high enough that the berth's floor plate stays out of the frame
  await wait(800);
  await shot('tardis-6-out');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['console', 'under', 'hall', 'west', 'east', 'loopWest', 'loopEast', 'south', 'wardrobe', 'library', 'pool', 'zero']);
};
