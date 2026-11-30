// Sorties: flies a docked ship out of the hangar and back in. voyage.js decides when; this
// file only knows how a ship winds up, lifts, flies out through the mouth in the far wall
// (airway.js lays the way, clear of everything in the hall), jumps, and later comes home, turns
// where it hovers over its berth and settles on it. A ship whose own file
// says it departs by vanishing fades from its berth instead, and fades back onto it. As a
// ship lifts its landing gear folds away, and whatever it stood on that is not its own (a
// cradle, a gantry) stays on the berth until it is home.
//
// A ship never leaves its berth's group, so the fleet still owns it: it is moved in the berth's
// own coordinates and hidden while it is away.
import { THREE, basic, glow } from '../storyboard/rig.js';
import { SHIPS, stanceOf, setGear, leaveGround, takeGround } from './ships/index.js';
import { T } from './deck.js';
import { CZ, HALL, PLAZA, BANNER, at as onRing, bearing } from './bowl.js';
import { createBanner, bannerStand } from './upright.js';
import { hullOf, facing, outAlong, inAlong, outTurn, inTurn, hoverIn } from './airway.js';
import { createRoutes, NOW, SOON, LATER } from './routes.js';
import { hullPieces } from './hullbox.js';
import { sightField } from './hangareye.js';

const WIND = 4;                                     // seconds a ship spools up on its berth, engines coming up
const RISE = 1.5;                                   // seconds a ship takes to rise off its berth to the height it flies at: brisk (owner, 2026-11-28)
const LIFT = 3.2;                                   // the least seconds to settle onto a berth
const CLIMB = 4;                                    // metres a second a ship settles onto its berth at, at the most
const CHARGE = 2.4;                                 // seconds it hangs out past the mouth, steadying, before the jump
const JUMP = 0.6;                                   // seconds the jump itself takes
const REACH = 2600;                                 // metres covered in the jump
const SPEED = 18;                                   // metres a second along the way out: unhurried, to be watched
const CRUISE = [6, 12];                             // the least and most seconds the way out or in may take
const UP = new THREE.Vector3(0, 1, 0);

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const step = (from, to, p) => {
  const k = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
// What a ship does on its own berth: its berth's question and beacon stand aside meanwhile.
const BERTH_WORK = new Set(['winding', 'lifting', 'landing']);
const turnTo = (ship, state) => {
  ship.state = state;
  ship.t = 0;
};

// Seconds a ship takes to settle onto its berth from the height it flies at. Rising off it
// takes RISE whatever the height.
const sinkOf = (ship) => Math.max(LIFT, ship.path.rise / CLIMB);
// Seconds each part of a flight takes, for a ship that moves its own parts as it goes: settling
// takes in turning round where it hovers and easing back over its berth. Each is found only for
// the part it is in: winding up, the way may not be laid yet.
const settleOf = (ship) => ship.path.turnIn + ship.path.backTime + sinkOf(ship);
const TIMES = { winding: () => WIND, lifting: () => RISE, charging: () => CHARGE, arriving: () => JUMP, landing: settleOf };
const timeOf = (ship, state) => TIMES[state]?.(ship);

export function createSorties(scene, fleet, { shadow }) {
  const ships = new Map();                          // berth key -> ship
  const effects = [];
  let sinceEnrol = 1;

  function drop(object) {
    object.traverse((child) => {
      if (child.isSprite) {
        child.material.dispose();
      } else if (child.isMesh) {
        child.geometry.dispose();
        child.material.map?.dispose();
        child.material.dispose();
      }
    });
    object.removeFromParent();
  }

  // The way out and home (airway.js): straight up off the berth, then nose first clear of
  // everything in the hall and through the mouth to the jump point. It is laid off the page's
  // thread for the layout now (routes.js), as much as it is `want`ed; `now` lays it at once if it
  // is not ready.
  const routes = createRoutes();
  const stamps = new WeakMap();                     // a layout -> the number it is kept under
  let laidIn = 0;
  // How far the hull reaches as its own parts move while it rises off its berth: at each share
  // of the rise, its parts' boxes in its own coordinates ([share, [[turn, min, max]]], hullbox.js
  // hullPieces). Found once, as it starts to wind up on its berth: its flight's hangar hook posed
  // through the lift, then back at rest for the wind-up to take on from.
  function liftPoses(ship) {
    if (ship.liftPoses || !ship.hangar) return;
    const parts = ship.craft.userData.parts;
    ship.liftPoses = [];
    for (let k = 0; k <= 10; k += 1) {
      ship.hangar(parts, 1, { state: 'lifting', progress: k / 10, clearance: Infinity });
      const pieces = hullPieces(ship.craft).map(({ turn, box }) => [turn.toArray(), box.min.toArray(), box.max.toArray()]);
      ship.liftPoses.push([ease(k / 10), pieces]);
    }
    ship.hangar(parts, 0, { state: 'winding', progress: 0, clearance: Infinity });
  }
  // What can stand between a camera and the ship in its hangar, for watching it (hangareye.js):
  // its berth's question and beacon not while they stand aside.
  function sightOf(ship) {
    const plan = fleet.plan();
    if (ship.sight?.plan !== plan) ship.sight = { plan, all: sightField(plan, ship.berth), aside: sightField(plan, ship.berth, { aside: true }) };
    return { field: ship.aside ? ship.sight.aside : ship.sight.all, wall: plan.wall };
  }
  function route(ship, { now = false, want = NOW } = {}) {
    const plan = fleet.plan();
    if (!stamps.has(plan)) {
      laidIn += 1;
      stamps.set(plan, laidIn);
      routes.keepOnly(laidIn);
    }
    const key = `${stamps.get(plan)}:${ship.key}`;
    if (!now && want !== NOW && routes.known(key)) return routes.get(key);
    const ask = { home: ship.home, dock: ship.dock, own: ship.berth, hull: hullOf(ship.berth.foot, ship.hangarBounds), upright: ship.upright, lifting: ship.liftPoses ?? [] };
    if (now) return routes.now(key, plan, ask);
    routes.ask(key, plan, ask, want);
    return routes.get(key);
  }
  // Its way laid before it is wanted: while it is away, the way home; while it is on its berth,
  // the way out, once its berth is where the layout now has it and nothing about the way waits
  // on its taking off (its own moving parts, found then).
  function layAhead(ship) {
    if (!fleet.plan().berths.includes(ship.berth)) return;
    if (ship.state === 'away') route(ship, { want: SOON });
    else if (ship.state === 'docked' && (!ship.hangar || ship.liftPoses)) route(ship, { want: LATER });
  }

  // Where the launch is watched from: the plaza in front of the berth, a little above the ship's
  // own floor.
  function watchOf(home) {
    const phi = bearing(home.x, home.z);
    const [x, z] = onRing(phi, PLAZA - 6);
    return new THREE.Vector3(x, Math.max(4, home.y + 4), z);
  }

  function pose(ship, at, turn, stretch = 1) {
    ship.at.copy(at);
    ship.craft.position.copy(ship.anchor.worldToLocal(at.clone()));
    ship.craft.quaternion.copy(ship.inverse).multiply(turn);
    if (ship.upright) ship.craft.scale.set(1, stretch, 1);
    else ship.craft.scale.set(1, 1, stretch);
  }

  // The empty berth's name while its ship is away: upright on the berth where the hull stood, as
  // every name in the hall is (upright.js), so it is read from across the hall.
  function berthMark(ship, place) {
    if (ship.mark) drop(ship.mark);
    const mark = new THREE.Group();
    mark.position.copy(ship.home);
    mark.quaternion.copy(ship.dock);
    const holder = createBanner(mark, {
      y: BANNER.foot, w: BANNER.w * 1.3, h: BANNER.h * 1.3, ppm: 200,
      grow: { seen: 22, least: 1, most: BANNER.most },
      face: { name: ship.name.toUpperCase(), under: `IN ORBIT  ·  ${place.toUpperCase()}`, accent: T.holo },
    });
    bannerStand(holder, BANNER.foot);
    scene.add(mark);
    ship.mark = mark;
  }

  function burst(at, dir, color) {
    const flash = glow(scene, color, 10, at.x, at.y, at.z, 1);
    effects.push({ object: flash, born: performance.now(), life: 520, run: (k) => {
      flash.scale.setScalar(10 + 110 * k);
      flash.material.opacity = 1 - k;
    } });
    const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1, 6, 1, true), basic('#CFE9FF', { additive: true, opacity: 0.9, fog: false, side: THREE.DoubleSide }));
    streak.scale.y = 1400;
    streak.quaternion.setFromUnitVectors(UP, dir);
    streak.position.copy(at).addScaledVector(dir, 700);
    scene.add(streak);
    effects.push({ object: streak, born: performance.now(), life: 700, run: (k) => {
      streak.material.opacity = 0.9 * (1 - k);
    } });
  }

  function setAway(ship) {
    ship.state = 'away';
    ship.craft.visible = false;
    ship.craft.scale.set(1, 1, 1);
    ship.flare.material.opacity = 0;
    ship.burn?.(ship.craft.userData.parts, 0);
    ship.hangar?.(ship.craft.userData.parts, 0, { state: ship.state });
  }

  function dock(ship) {
    ship.state = 'docked';
    ship.craft.position.copy(ship.local);
    ship.craft.quaternion.identity();
    ship.craft.scale.set(1, 1, 1);
    ship.craft.visible = true;
    ship.flare.material.opacity = 0;
    ship.at.copy(ship.home);
    setGear(ship.craft, 0);
    ship.burn?.(ship.craft.userData.parts, 0);
    ship.hangar?.(ship.craft.userData.parts, 0, { state: ship.state });
    takeGround(ship.craft);
    if (ship.mark) drop(ship.mark);
    ship.mark = null;
    shadow();
  }

  function forget(ship) {
    // A bay that was rebuilt while its ship was out: what the ship left on the berth goes with it.
    for (const item of ship.craft.userData.stance?.ground ?? []) if (item.object.parent !== item.parent) drop(item.object);
    if (ship.mark) drop(ship.mark);
    ships.delete(ship.key);
  }

  // Where a ship's berth has it in the world: its home, the turn of its berth, and the way
  // its nose faces. Taken again whenever the fleet may have moved it to another berth.
  function settle(ship, berth) {
    const { craft, anchor } = ship;
    anchor.updateWorldMatrix(true, true);
    ship.berth = berth.berth;
    ship.dock = anchor.getWorldQuaternion(new THREE.Quaternion());
    ship.inverse = ship.dock.clone().invert();
    ship.home = anchor.getWorldPosition(new THREE.Vector3());
    ship.forward = new THREE.Vector3(0, 0, 1).applyQuaternion(ship.dock);
    ship.watch = watchOf(ship.home);
    if (ship.state === 'docked') {
      ship.at.copy(ship.home);
      ship.dir.copy(ship.forward);
      ship.box = new THREE.Box3().setFromObject(craft);
    }
    if (ship.mark) {
      ship.mark.position.copy(ship.home);
      ship.mark.quaternion.copy(ship.dock);
    }
  }

  // Follow the fleet's docked ships. The fleet builds a ship afresh when it comes out of the
  // stores, and may move one to another berth when the layout changes.
  function enrol() {
    const live = new Set();
    for (const berth of fleet.berths()) {
      const key = `${berth.machine}:${berth.id}`;
      live.add(key);
      const known = ships.get(key);
      if (known && known.craft === berth.craft) {
        // At rest on a berth, or away with its berth empty: the berth may have moved.
        const moved = known.berth !== berth.berth;
        if (moved && berth.still && (known.state === 'docked' || known.state === 'away')) settle(known, berth);
        continue;
      }
      if (known) forget(known);
      const { craft, anchor } = berth;
      // Its size in its own coordinates, at rest (the fleet measured it: bowl.js's footprint).
      const f = berth.berth.foot;
      const size = new THREE.Vector3(f.maxX - f.minX, f.top + f.below, f.maxZ - f.minZ);
      const reach = { fore: f.maxZ, aft: -f.minZ, half: Math.max(-f.minX, f.maxX), tall: f.top, below: f.below };
      const centre = new THREE.Vector3((f.minX + f.maxX) / 2, (f.top - f.below) / 2, (f.minZ + f.maxZ) / 2);
      const upright = size.y > 10 && size.y > size.z * 1.2;
      const spec = SHIPS.find((ship) => ship.id === berth.id);
      const flare = glow(craft, '#BFE4FF', 5 + Math.min(size.x, 12) * 0.6, centre.x, upright ? -f.below - 0.4 : centre.y, upright ? centre.z : f.minZ - 0.4, 0);
      const flight = spec?.interior?.flight ?? {};
      const { burn, hangar, hangarBounds, hangarStyle } = flight;
      const sublight = hangarStyle === 'sublight';
      flare.visible = !sublight && !burn && !hangar;  // a ship can paint its own burn at the same intensity
      const ship = {
        key, machine: berth.machine, id: berth.id, name: spec?.name ?? berth.id, role: spec?.role ?? 'Ship', accent: spec?.accent ?? T.holo,
        vanish: spec?.depart?.style === 'vanish' ? spec.depart : null,
        craft, anchor, local: new THREE.Vector3(), at: new THREE.Vector3(), dir: new THREE.Vector3(),
        size, reach, upright, flare, flareSize: flare.scale.x, burn, watchBurn: spec?.interior?.flight?.watchBurn, hangar, hangarBounds, gearTiming: flight.gearTiming,
        sublight, stretch: flight.stretch !== false, burst: flight.burst !== false,
        state: 'docked', path: null, toward: null, t: 0, mark: null, spin: (key.length * 37) % 6,
      };
      settle(ship, berth);
      ships.set(key, ship);
    }
    for (const ship of [...ships.values()]) if (!live.has(ship.key)) forget(ship);
  }

  function fly(ship, dt, seconds) {
    const curve = ship.path?.curve;                 // none yet while it spools up waiting for its way
    const up = ship.path?.up;
    const end = curve?.getPointAt(1);
    const cruise = curve ? Math.min(CRUISE[1], Math.max(CRUISE[0], curve.getLength() / SPEED)) : CRUISE[0];
    ship.t += dt;
    const state = ship.state;
    ship.flare.material.opacity = 0.75 + 0.25 * Math.sin(seconds * 40 + ship.spin);
    ship.flare.scale.setScalar(ship.flareSize);
    let progress = 0;
    if (ship.vanish) {
      // It never leaves its berth: it fades from it, and later fades back.
      const p = Math.min(1, ship.t / ship.vanish.seconds);
      const gone = ship.state === 'winding' ? p : 1 - p;
      ship.flare.material.opacity = 0;
      pose(ship, ship.home, ship.dock);
      ship.vanish.frame(gone, ship.craft.userData.parts);
      // A hull that is more gone than there throws no shadow.
      if (ship.faint !== gone > 0.5) {
        ship.faint = gone > 0.5;
        ship.craft.traverse((child) => {
          if (!child.isMesh) return;
          child.userData.cast ??= child.castShadow;
          child.castShadow = child.userData.cast && !ship.faint;
        });
      }
      if (p < 1) return;
      if (ship.state === 'winding') setAway(ship);
      else dock(ship);
      return;
    }
    if (ship.state === 'winding') {
      // Spooling up: the engines brighten and the hull shivers and hops on its gear.
      const p = Math.min(1, ship.t / WIND);
      progress = p;
      if (ship.sublight) {
        pose(ship, ship.home, ship.dock);
        ship.flare.material.opacity = 0.35 * step(0, 1, p);
      } else {
        const hop = Math.abs(Math.sin(p * Math.PI * 3)) * 0.35 * (1 - p * 0.4);
        pose(ship, ship.home.clone().addScaledVector(UP, hop + Math.sin(seconds * 46) * 0.05 * p), ship.dock);
        ship.flare.material.opacity = p * (0.7 + 0.3 * Math.sin(seconds * 30));
        ship.flare.scale.setScalar(ship.flareSize * (0.5 + 1.1 * p));
      }
      ship.path ??= route(ship);
      if (p === 1 && ship.path) turnTo(ship, 'lifting');
    } else if (ship.state === 'lifting') {
      // Straight up to the height it flies at.
      const p = Math.min(1, ship.t / RISE);
      progress = p;
      pose(ship, ship.home.clone().lerp(up, ease(p)), ship.dock);
      setGear(ship.craft, step(...(ship.gearTiming?.retract ?? [0.15, 1]), p));
      if (ship.sublight) ship.flare.material.opacity = 0.35 + 0.65 * step(0, 1, p);
      if (p === 1) turnTo(ship, 'outbound');
    } else if (ship.state === 'outbound') {
      const s = Math.min(1, ship.t / cruise);
      const p = outAlong(s);
      pose(ship, curve.getPointAt(p), outTurn(ship.path, p, ship.upright));
      ship.dir.copy(curve.getTangentAt(p));
      if (ship.sublight) ship.flare.material.opacity = 1;
      if (s === 1) {
        if (ship.sublight) {
          setAway(ship);
          return;
        }
        turnTo(ship, 'charging');
      }
    } else if (ship.state === 'charging') {
      const p = Math.min(1, ship.t / CHARGE);
      progress = p;
      pose(ship, end, facing(curve.getTangentAt(1), ship.upright).slerp(facing(ship.toward, ship.upright), ease(p)));
      ship.dir.copy(ship.toward);
      ship.flare.scale.setScalar(ship.flareSize * (1 + 1.6 * p));
      if (p === 1) turnTo(ship, 'jumping');
    } else if (ship.state === 'jumping') {
      const p = Math.min(1, ship.t / JUMP);
      progress = p;
      pose(ship, end.clone().addScaledVector(ship.toward, REACH * p ** 3), facing(ship.toward, ship.upright), ship.stretch ? 1 + 18 * p : 1);
      ship.flare.scale.setScalar(ship.flareSize * 2.6);
      if (p === 1) {
        if (ship.burst) burst(end, ship.toward, ship.accent);
        setAway(ship);
      }
    } else if (ship.state === 'arriving') {
      const p = Math.min(1, ship.t / JUMP);
      progress = p;
      pose(ship, end.clone().addScaledVector(ship.toward, REACH * (1 - p) ** 3), facing(ship.toward.clone().negate(), ship.upright), ship.stretch ? 1 + 18 * (1 - p) : 1);
      if (p === 1) turnTo(ship, 'inbound');
    } else if (ship.state === 'inbound') {
      // Nose first back along the way, easing to a hover where it turns round.
      const s = Math.min(1, ship.t / cruise);
      const p = ship.path.rest + (1 - ship.path.rest) * inAlong(s);
      const along = inTurn(ship.path, p, ship.upright);
      const turn = ship.sublight ? along : facing(ship.toward.clone().negate(), ship.upright).slerp(along, step(0, 0.12, s));
      pose(ship, curve.getPointAt(p), turn);
      ship.dir.copy(curve.getTangentAt(p)).negate();
      if (ship.sublight) ship.flare.material.opacity = 1 - 0.65 * step(0, 1, s);
      if (s === 1) turnTo(ship, 'landing');
    } else if (ship.state === 'landing') {
      // Round where it hovers until its nose points the way its berth faces, eased back over
      // its berth, and down onto it.
      const { turnIn, backTime, rest } = ship.path;
      const lift = sinkOf(ship);
      const k = Math.min(1, ship.t / turnIn);
      const b = backTime ? Math.min(1, Math.max(0, (ship.t - turnIn) / backTime)) : 1;
      const p = Math.min(1, Math.max(0, (ship.t - turnIn - backTime) / lift));
      progress = Math.min(1, ship.t / settleOf(ship));
      const over = b < 1 ? curve.getPointAt(rest * (1 - step(0, 1, b))) : up;
      pose(ship, over.clone().lerp(ship.home, ease(p)), k < 1 ? hoverIn(ship.path, ease(k)) : ship.dock);
      setGear(ship.craft, 1 - step(...(ship.gearTiming?.deploy ?? [0, 0.75]), p));
      if (ship.sublight) ship.flare.material.opacity = 0.35 * (1 - step(0, 1, p));
      else ship.flare.material.opacity *= 1 - p;
      if (progress === 1) dock(ship);
    }
    ship.burn?.(ship.craft.userData.parts, ship.flare.material.opacity, ship.state === 'away' || ship.state === 'docked' ? 'docked' : state, progress, seconds);
    if (ship.hangar && ship.state !== 'docked' && ship.state !== 'away') {
      const duration = timeOf(ship, state);
      const along = duration ? Math.min(1, ship.t / duration) : 0;
      ship.hangar(ship.craft.userData.parts, ship.flare.material.opacity, {
        state,
        progress: state === ship.state ? along : 1,
        clearance: CZ - HALL - ship.at.z - (ship.hangarBounds?.aft ?? ship.reach.aft),
      });
    }
  }

  return {
    // Every ship that can be boarded: its name, where its berth is, what it is doing, and its
    // box and its hull for telling whether it is faced (facing.js).
    list() {
      return [...ships.values()].map((ship) => ({ key: ship.key, id: ship.id, name: ship.name, role: ship.role, machine: ship.machine, state: ship.state, home: ship.home, tall: ship.size.y, box: ship.box, hull: ship.craft.userData.hull }));
    },
    // A docked ship's own model, for the cabin to board. Nothing while it is flying or away.
    craft(key) {
      const ship = ships.get(key);
      return ship && ship.state === 'docked' ? { craft: ship.craft } : null;
    },
    // Where a ship is right now, for a camera that follows it. `end` is the jump point past the
    // mouth while it is flying, or null.
    track(key) {
      const ship = ships.get(key);
      return ship ? { state: ship.state, t: ship.t, at: ship.at, clear: ship.path?.clear ?? null, path: ship.path ?? null, dir: ship.dir, home: ship.home, forward: ship.forward, size: ship.size, upright: ship.upright, vanish: !!ship.vanish, watch: ship.watch, watchBurn: ship.watchBurn, end: ship.path?.curve.getPointAt(1) ?? null, mid: ship.path?.curve.getPointAt(0.3) ?? null, toward: ship.toward ?? null, sight: () => sightOf(ship) } : null;
    },
    // Send a docked ship out. `place` is the space it has gone out for, painted on its empty berth.
    launch(key, place) {
      enrol();
      const ship = ships.get(key);
      if (!ship || ship.state !== 'docked') return false;
      liftPoses(ship);
      ship.path = route(ship);                      // null until it is laid; the ship spools up meanwhile
      // Away beyond the mouth, a little to the side it left from and a little up.
      ship.toward = new THREE.Vector3(Math.sign(ship.home.x || 1) * 0.12, 0.1, -1).normalize();
      ship.dir.copy(ship.forward);
      stanceOf(ship.craft);                           // found now, while the ship is still at rest
      leaveGround(ship.craft, ship.anchor);
      turnTo(ship, 'winding');
      berthMark(ship, place);
      return true;
    },
    // Cut the flight out short: the ship is simply gone.
    skip(key) {
      const ship = ships.get(key);
      if (ship && ['winding', 'lifting', 'outbound', 'charging', 'jumping'].includes(ship.state)) setAway(ship);
    },
    // Cut the flight home short: a ship on its way in is on its berth at once.
    land(key) {
      const ship = ships.get(key);
      if (!ship || !['arriving', 'inbound', 'landing'].includes(ship.state)) return;
      if (ship.vanish) ship.vanish.frame(0, ship.craft.userData.parts);
      dock(ship);
    },
    // Bring a ship that is away back to its berth.
    recall(key) {
      const ship = ships.get(key);
      if (!ship || ship.state !== 'away') return false;
      ship.path = route(ship, { now: true });       // laid while it was away, should its berth have moved
      if (ship.sublight) {
        const { curve } = ship.path;
        ship.dir.copy(curve.getTangentAt(1)).negate();
        pose(ship, curve.getPointAt(1), facing(ship.dir, ship.upright));
        turnTo(ship, 'inbound');
        ship.burn?.(ship.craft.userData.parts, 1);
      } else {
        turnTo(ship, 'arriving');
      }
      setGear(ship.craft, 1);
      ship.craft.visible = true;
      if (!ship.sublight && !ship.vanish && ship.burst) burst(ship.path.curve.getPointAt(1), ship.toward, ship.accent);
      return true;
    },
    tick(dt, seconds) {
      sinceEnrol += dt;
      if (sinceEnrol > 0.5) {
        sinceEnrol = 0;
        enrol();
      }
      let moving = false;
      for (const ship of ships.values()) {
        const working = BERTH_WORK.has(ship.state);
        if (working !== !!ship.aside) {
          ship.aside = working;
          fleet.aside?.(ship.key, working);
        }
        layAhead(ship);
        if (ship.state === 'docked' || ship.state === 'away') continue;
        fly(ship, dt, seconds);
        moving = true;
      }
      if (moving) shadow();
      const stamp = performance.now();
      for (let i = effects.length - 1; i >= 0; i -= 1) {
        const effect = effects[i];
        const k = Math.min(1, (stamp - effect.born) / effect.life);
        effect.run(k);
        if (k === 1) {
          drop(effect.object);
          effects.splice(i, 1);
        }
      }
    },
  };
}
