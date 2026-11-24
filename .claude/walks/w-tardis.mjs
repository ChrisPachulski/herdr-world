// The TARDIS on the merged branch, walked with held keys: from the porch through the police
// box's doors onto the landing, down the ramp to the platform, round the console, down the back
// steps into the pit, round to the stair under the grating and down it, round the space below
// and back up, then out along the corridors: the west corridor to the wardrobe, the west loop and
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
const { PIT, STAIR, LANDING, CLIMB, LADDER: { a: LADDER }, PERCH: { y: PERCH }, GALLERY: { end: GALLERY_END }, WELL, STRUTS, STEPS, SEAT, HEAD: RAMP_HEAD, DOORS_Z } = PLAN;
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

// The stair at the end of the west spur (plan.js UPPER): up toward -x and -z, the landing turning right.
const SPUR = [-24, -33];
const UP = [-0.6, -0.8];
const ON = [0.8, -0.6];
const stairAt = (d, side = 0) => [SPUR[0] + UP[0] * d + ON[0] * side, 0, SPUR[1] + UP[1] * d + ON[1] * side];
const WARDROBE = [-24, -20];
const ZERO = [0, -45.5];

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
  await leg('through the doors onto the landing', await walkTo(page, P(0.52, 0.3), { label: 'in', where: 'room' }), 'console');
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
  await leg('across the landing to the ramp head', await route(page, [P(-0.8, RAMP_HEAD + 0.55, LANDING), P(0, RAMP_HEAD + 0.4, LANDING)], { label: 'landing', tol: 0.3 }), 'console');
  await face(page, [-3.2, 2.6, 2.0], 0.05);
  await wait(800);
  await shot('tardis-1a-stair-overhead');
  await leg('down the ramp onto the platform', await route(page, [P(0, RAMP_HEAD - 0.2), P(0, PLAN.FOOT - 0.1), P(0, HELM + 0.6)], { label: 'ramp' }), 'console');
  await face(page, [0, 2.5, -4], 0.05);
  await wait(800);
  await shot('tardis-2-platform');
  await fps(page, 'TARDIS: console room, the platform looking past the rotor');
  await leg('round the console by its left side', await route(page, arc(0, -Math.PI, 2.0), { label: 'round' }), 'console');
  // Down the back steps, then clear of the cut beside them before turning round the pit.
  const below = [P(0, STEPS.bottom - 0.3), P(-1.0, STEPS.bottom - 0.35)];
  await leg('down the back steps into the pit', await route(page, [P(0, STEPS.top + 0.6), ...below], { label: 'steps' }), 'console');
  // The well's cut reaches to WELL.head + 0.12 and the pit a little past it: the stair's head is
  // come at round the pit's outer edge.
  const HEAD = [polar(3.85, WELL.head + 0.25), polar(4.06, WELL.head + 0.25), polar(STAIR, WELL.head + 0.25)];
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
  await leg('round the pit to the corridor mouth', await route(page, [...HEAD.slice().reverse().slice(1), ...arc(3.85, 3.5, ROUND), ...below.slice().reverse()], { label: 'pit back', tol: 0.25 }), 'console');

  // The corridors, at the pit's level.
  await leg('up the corridor from the console room', await route(page, [P(0, -11), P(0, -13.5), P(0, -15.8)], { label: 'hall' }), 'hall');
  await workZone('hall');
  await leg('into the west corridor', await route(page, [P(-1.4, -16.4), P(-5, -17.6), P(-10, -20)], { label: 'west' }), 'west');
  await workZone('west');
  await leg('on to the wardrobe door', await route(page, [P(-14, -20), P(-18.8, -20)], { label: 'west on' }), 'west');
  await leg('into the wardrobe', await walkTo(page, P(-20.8, -20), { label: 'wardrobe' }), 'wardrobe');
  await leg('round the wardrobe to the mirror and the rail', await route(page, about(WARDROBE, Math.PI / 2, 3.9, 3.2), { label: 'wardrobe round' }), 'wardrobe');
  await workZone('wardrobe');
  await leg('back out of the wardrobe', await route(page, [...about(WARDROBE, 3.9, Math.PI / 2, 3.2), P(-18.8, -20), P(-14, -20)], { label: 'wardrobe out' }), 'west');
  await leg('down the west loop', await route(page, [P(-14, -21), P(-14, -27)], { label: 'loop west' }), 'loopWest');
  await workZone('loopWest');
  await leg('along the west spur to the stair', await route(page, [P(-21, -29), P(SPUR[0], SPUR[1])], { label: 'spur' }), 'loopWest');
  await leg('up the stair to the landing', await route(page, [stairAt(1.6), stairAt(4.0), stairAt(6.0), stairAt(6.15, 1.9)], { label: 'stair up', tol: 0.35 }), 'loopWest');
  // The landing overlaps the stair's head on the side it turns to: back onto the head, then down
  // the far side of the treads, clear of the landing's edge 0.65 m above them.
  await leg('back down the stair', await route(page, [stairAt(6.2, -0.1), stairAt(5.0, -0.25), stairAt(3.0, -0.25)], { label: 'stair down', tol: 0.2 }), 'loopWest');
  await leg('back along the spur', await route(page, [stairAt(1.6), P(SPUR[0], SPUR[1]), P(-21, -29), P(-14, -27)], { label: 'spur back', tol: 0.35 }), 'loopWest');
  await leg('round the west loop to the south corridor', await route(page, [P(-9, -32), P(-1.2, -33.8), P(0, -34)], { label: 'loop west on' }), 'south');
  await workZone('south');
  await leg('down the south corridor to the zero room', await route(page, [P(0, -36), P(0, -40.6), P(0, -42.3)], { label: 'south' }), 'zero');
  await leg('round the zero room', await route(page, [P(2.6, -44), P(2.9, -47), P(1.2, -48.6), P(2.9, -47), P(2.6, -44), P(0, -42.3)], { label: 'zero' }), 'zero');
  await workZone('zero');
  await leg('back up to the south corridor', await walkTo(page, P(0, -39), { label: 'zero out' }), 'south');
  await leg('down the south spur and back', await route(page, [P(0, -36), P(8, -38), P(12, -43), P(8, -38), P(0, -36), P(0, -34)], { label: 'south spur' }), 'south');
  await leg('round the east loop', await route(page, [P(1.2, -33.8), P(9, -32), P(14, -27), P(14, -21)], { label: 'loop east' }), 'loopEast');
  await workZone('loopEast');
  await leg('into the east corridor and up its spur', await route(page, [P(14, -20), P(10, -20), P(12, -14), P(17, -11)], { label: 'east spur' }), 'east');
  await workZone('east');
  await leg('back down the spur and on to the library door', await route(page, [P(12, -14), P(10, -20), P(14, -20), P(19.8, -20)], { label: 'east' }), 'east');
  await leg('into the library', await walkTo(page, P(21.5, -20), { label: 'library' }), 'library');
  await leg('between the table and the shelves', await route(page, [P(25, -23.6), P(27.6, -24.2)], { label: 'library in' }), 'library');
  await workZone('library');
  // Round the end of the first bookcase (x 25.55 to 26.45, down to z -29.5) to the stair's foot.
  await leg('up the gallery stair', await route(page, [P(27.6, -30.1), P(25.0, -30.1), P(24.9, -29.4), P(21.2, -29.4), P(20.25, -28.6), P(20.25, -24)], { label: 'gallery', tol: 0.3 }), 'library');
  await leg('back down the gallery stair', await route(page, [P(20.25, -28.6), P(21.2, -29.4), P(24.9, -29.4), P(25.0, -30.1), P(27.6, -30.1), P(27.6, -28.8)], { label: 'gallery down', tol: 0.3 }), 'library');
  await leg('through to the pool', await route(page, [P(27.6, -31), P(27.5, -33.4)], { label: 'pool' }), 'pool');
  await leg('along the pool deck', await route(page, [P(23.5, -33.4), P(31.5, -33.4), P(27.5, -33.4)], { label: 'pool deck' }), 'pool');
  await workZone('pool');
  await leg('back through the library', await route(page, [P(27.6, -31), P(27.6, -28.8), P(27.6, -24.2), P(25, -23.6), P(21.5, -20), P(19.8, -20)], { label: 'library out' }), 'east');
  await leg('back along the east corridor', await route(page, [P(14, -20), P(10, -20), P(5, -17.6), P(1.4, -16.4), P(0, -15.8)], { label: 'east back' }), 'hall');
  await leg('down the corridor to the console room', await route(page, [P(0, -13), P(0, -7.0), P(0, STEPS.bottom + 0.2)], { label: 'hall back' }), 'console');
  await leg('up the back steps onto the platform', await route(page, [P(0, STEPS.bottom + 0.2), P(0, STEPS.top + 0.6)], { label: 'steps up' }), 'console');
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
