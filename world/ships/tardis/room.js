// The console room, as the tenth Doctor's series shows it (frames 14 to 25, 30, 33, 34, 39 to 43): its
// shell is cast in shell.js (the walls, dome, bay, canopy and the hidden leaf over the way into the
// corridors); here are the cables hung slack over it, the leaf's rule, and the room's light: dark and amber
// at home and a saturated hazy teal in flight. The floors are deck.js's, the struts coral.js's.
import { THREE, std } from '../../../storyboard/rig.js';
import { TAU, crustSkin } from './kit.js';
import { PIT, WALL, CANOPY, BACK, BAY, MOUTH, LATCH, mouthStop, domeAt, domeY } from './plan.js';
import * as coralPart from './coral.js';
import { cast, M } from './areas/halls/shapes.js';
import { shell, frame, lean, CROWNED, CORDS } from './shell.js';
import { tone } from './shell-light.js';
import { metal, plain } from './worn.js';

const AMBER = '#FFB868';
const FLIGHT = '#20D8B0';                           // the green-teal the room floods with in flight (25)

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
// How far across from the hidden leaf's middle a point [x, y, z] stands.
const acrossOf = (p) => p[0] * Math.cos(BACK) - p[2] * Math.sin(BACK);
// Whether a bearing is over the stair and the gallery, where the wall stands open as a bay (plan.js BAY).
const inBay = (a) => wrap(a) >= BAY.a0 && wrap(a) <= BAY.a1;

// The leaf's rule (plan.js MOUTH), a frame at a time: `feet` is where the owner stands on foot,
// or null. From the console room it gives only to feet held against it: within MOUTH.press of
// where the wall stops them, across its stretch, and all but still, for MOUTH.hold. Walking by
// along the wall is too quick to count, and nothing opens it from further off. Once open it
// stays so while the owner stands by it, and shuts when they walk on into the room. One coming
// back down the corridor finds it opening ahead of them, as any door does. Sets LATCH.mouth, which
// the plan's floor through the wall and the sight of the corridor go by.
export function mouthStep(mouth, feet, dt) {
  const was = mouth.was;
  mouth.was = feet ? [feet.x, feet.z] : null;
  if (!feet) {
    mouth.held = 0;
    mouth.want = false;
  } else {
    const r = Math.hypot(feet.x, feet.z);
    const level = Math.abs(feet.y - PIT) < 0.6;
    const across = Math.abs(acrossOf([feet.x, 0, feet.z]));
    const toward = feet.x * Math.sin(BACK) + feet.z * Math.cos(BACK);     // how far from the room's middle toward the leaf
    if (level && ((across <= MOUTH.walk + 0.05 && toward > 0 && r > mouthStop(across) + 0.03) || r > WALL + 0.05)) {
      // Past where the wall stops the feet: in the way through, or in the corridors beyond.
      mouth.held = 0;
      mouth.want = Math.hypot(across, toward - WALL) < MOUTH.near;
    } else {
      const before = level && toward > 0 && across <= MOUTH.walk + 0.05;
      const speed = was && dt > 0 ? Math.hypot(feet.x - was[0], feet.z - was[1]) / dt : Infinity;
      const pressing = before && r >= mouthStop(across) - MOUTH.press && speed <= MOUTH.slow;
      mouth.held = pressing ? mouth.held + dt : 0;
      if (mouth.held >= MOUTH.hold) mouth.want = true;
      if (!(level && toward > 0 && across <= MOUTH.walk + 0.4 && r >= mouthStop(across) - MOUTH.linger)) mouth.want = false;
    }
  }
  mouth.open = Math.min(1, Math.max(0, mouth.open + ((mouth.want ? 1 : -1) * dt) / MOUTH.seconds));
  LATCH.mouth = mouth.open;
  // Back into the wall's depth over the first quarter, then up out of sight.
  const ease = (p) => p * p * (3 - 2 * p);
  const sunk = ease(Math.min(1, mouth.open / 0.25));
  const risen = ease(Math.max(0, (mouth.open - 0.25) / 0.75));
  mouth.leaf.position.set(Math.sin(BACK) * MOUTH.recede * sunk, (MOUTH.crown + 0.15) * risen, Math.cos(BACK) * MOUTH.recede * sunk);
  mouth.leaf.visible = mouth.open < 1;
  return mouth;
}


///////////////
// Cables and hoses
///////////////

// The cables and hoses across the dome, each [from, to, sag, radius, what it is made of, and which way it
// leaves the ceiling at either end], hung in slack bundles side by side: from round the canopy's cornice out to
// the dome, across the room from one side of the dome to the other, and from limb to limb across the struts.
// Each hangs between the struts and well over every head.
const onDome = (a, r) => polar(a, r, domeY(r) - 0.03);
const outOf = (a, r) => {
  const e = (domeY(r - 0.05) - domeY(r + 0.05)) / 0.1;
  const l = Math.hypot(1, e);
  return [(-e * Math.sin(a)) / l, -1 / l, (-e * Math.cos(a)) / l];
};
// A cable's line: a smooth slack curve that wanders a little.
const slack = ({ from, to, sag, seed }, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n;
  const wander = 0.05 * Math.sin(u * Math.PI) * Math.sin(u * 9 + seed * 2.1);
  return [from[0] + (to[0] - from[0]) * u + wander, from[1] + (to[1] - from[1]) * u - sag * 4 * u * (1 - u) * (1 + 0.12 * Math.sin(u * 5 + seed)), from[2] + (to[2] - from[2]) * u - wander];
});
// How low one may hang: never under 2.4 m over the platform.
const eased = (one) => ({ ...one, sag: Math.min(one.sag, (one.from[1] + one.to[1]) / 2 - 2.4, Math.min(one.from[1], one.to[1]) - 2.4) });
function drapes() {
  const paths = coralPart.strutPaths();
  const limbs = paths.flatMap(({ trunk, limbs }) => [trunk, ...limbs]).flatMap((points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getSpacedPoints(16));
  // How far the nearest limb's middle is from any of these cables.
  const room = (cables) => Math.min(...cables.flatMap((one) => slack(eased(one)).map(([x, y, z]) => Math.min(...limbs.map((p) => Math.hypot(p.x - x, p.y - y, p.z - z))))));
  const hung = [];
  // The first way of hanging a bundle, turned a little about the room, that keeps it out of the coral.
  const clearOf = (hang) => {
    let best = null;
    for (const turn of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4, 0.5, -0.5]) {
      const cables = hang(turn);
      const far = room(cables);
      if (!best || far > best.far) best = { cables, far };
      if (far > 0.45) break;
    }
    hung.push(...best.cables);
  };
  const bundle = (from, to, sag, r, count, seed, ribbed, [out, into] = []) => {
    const over = [to[0] - from[0], to[2] - from[2]];
    const long = Math.hypot(...over) || 1;
    const side = [-over[1] / long, over[0] / long];
    return Array.from({ length: count }, (_, s) => {
      const off = (s - (count - 1) / 2) * (r * 2.7);
      const move = (p) => [p[0] + side[0] * off, p[1], p[2] + side[1] * off];
      const what = ribbed && s % 2 === 0 ? CORDS.hose : [CORDS.rubber, CORDS.cloth, CORDS.copper][Math.floor(hash(seed + s * 3) * 2.4)];
      const slim = what === CORDS.copper ? 0.45 : what === CORDS.cloth ? 0.7 : 1;
      return { from: move(from), to: move(to), sag: sag * (0.86 + 0.32 * hash(seed + s)), r: r * slim * (0.85 + 0.2 * hash(seed * 2 + s)), what, out, into, seed: seed + s };
    });
  };
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.25 * hash(i * 3.7) + 0.2;
    const [b, r] = [a + 0.3 * (hash(i * 1.3) - 0.5), 5.3 + 1.0 * hash(i * 5.1)];
    clearOf((turn) => bundle(polar(a + turn, CROWNED - 0.02, domeY(CROWNED) - 0.09), onDome(b + turn, r), 0.75 + 0.6 * hash(i * 2.9), 0.05, 3, i * 3, i % 3 !== 1, [[0, -1, 0], outOf(b + turn, r)]));
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.5;
    const [b, r, q] = [a + 1.1 + 0.5 * hash(i * 7.3), 5.0 + 0.5 * hash(i * 6.1), 4.9];
    clearOf((turn) => bundle(onDome(a + turn, r), onDome(b + turn, q), 1.1 + 0.6 * hash(i * 8.7), 0.062, 2, i * 5 + 40, true, [outOf(a + turn, r), outOf(b + turn, q)]));
  }
  // Across the struts: from one strut's limb to the next one's, tied round each. None from the last to
  // the first: that pair crosses over the walkway, where a cable would meet the head of one who jumps.
  paths.slice(0, -1).forEach((path, i) => {
    const [here, next] = [path.limbs[1], paths[i + 1].limbs[0]];
    const [mine, yours] = [here, next].map((points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))));
    hung.push(...bundle(mine.getPointAt(0.34 + 0.1 * hash(i * 4.1)).toArray(), yours.getPointAt(0.34 + 0.1 * hash(i * 9.7)).toArray(), 0.5 + 0.4 * hash(i * 1.9), 0.04, 2, i * 7 + 90, i % 2 === 0));
  });
  // None hangs lower than 2.4 m over the platform, and none crosses the bay. One that would hang
  // as a straight rod is left out: a cable with no slack is no cable.
  return hung.flatMap((one) => {
    const { from, to } = one;
    const crossing = [0, 0.25, 0.5, 0.75, 1].some((u) => {
      const [x, z] = [from[0] + (to[0] - from[0]) * u, from[2] + (to[2] - from[2]) * u];
      return inBay(Math.atan2(x, z)) && Math.hypot(x, z) > CROWNED + 0.3;
    });
    const hangs = eased(one);
    return crossing || hangs.sag < 0.3 ? [] : [hangs];
  });
}

// Hang them: each a smooth slack line, never quite its neighbour's, going into the ceiling through a brass
// gland on a bolted plate.
function fittings(gathered) {
  const still = new THREE.Matrix4();
  for (const { from, to, sag, r, what, out, into, seed } of drapes()) {
    const all = { put: (piece, matrix, how) => gathered.put(piece, matrix, { within: 2.6, toward: Math.atan2(from[0], from[2]), ...how }) };
    const c = cast(99, false);
    const points = slack({ from, to, sag, seed });
    const n = points.length - 1;
    c.pipe(points, r, what, lean() ? 5 : 8, lean() ? 14 : 30);
    all.put(c.done(false), still, { seed: hash(seed), lit: 0.1 });
    for (const [at, way] of [[from, out], [to, into]]) {
      if (!way) continue;
      const g = cast(99, false);
      g.turned(0, 0, [[r + 0.055, -0.05, M.iron, 0.4, 1], [r + 0.055, 0.02, M.iron, 0.8, 1], [r + 0.045, 0.03, M.steel, 1, 1], [r + 0.03, 0.03, M.iron, 1], [r + 0.026, 0.075, M.brass, 0.9], [r + 0.016, 0.085, M.brass, 1], [r + 0.008, 0.12, M.brass, 1], [r * 0.8, 0.122, M.brass, 0.8]], lean() ? 6 : 12);
      all.put(g.done(false), frame(at, Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0].map((v, k) => v - way[k] * way[1]), way), { seed: hash(seed + 5) });
    }
    // Tied round the limb it hangs from.
    if (!out) for (const [at, near] of [[points[0], points[1]], [points[n], points[n - 1]]]) {
      const g = cast(99, false);
      g.turned(0, 0, [[r * 1.1, -0.05, M.cloth, 0.6], [r * 1.7, -0.03, M.cloth, 0.9], [r * 1.6, 0.0, M.cloth, 1], [r * 1.75, 0.03, M.cloth, 1], [r * 1.05, 0.06, M.cloth, 0.8]], lean() ? 6 : 12);
      const way = near.map((v, k) => v - at[k]);
      const mid = at.map((v, k) => v + way[k] * 0.75);
      all.put(g.done(false), frame(mid, [-way[2] * 0.01, 1, way[0] * 0.01].map((v, k) => v * 1), way.map((v) => v)), { seed: 0.4 });
    }
  }
}

///////////////
// The room
///////////////

// The fill light over the whole inside. The console room is dark and lives on its lamps and its
// glow, so its fill is low; the other rooms keep the fill they were built under, and it eases from
// one to the other as the owner walks between them. In flight the console room's fill rises and
// turns teal-cyan.
const AIR = { console: 0.27, flight: 0.16, elsewhere: 1.2, ease: 2.5 };
const FOG = { rest: 0.018, flight: 0.1 };           // the haze's density at home and in flight
// The three amber pools low on the wall (bearing, height).
const POOLS = [[1.2, 0.1], [Math.PI, 0.3], [-2.0, 0.1]];

// The room's lights and air, and the shell. Returns what idle moves.
export function build({ scene, zones, mats }) {
  scene.background = new THREE.Color('#070402');
  scene.fog = new THREE.FogExp2('#140A04', FOG.rest);
  const air = new THREE.HemisphereLight('#FFB070', '#1E0E04', AIR.console);
  scene.add(air);
  const room = zones.console;
  const pools = POOLS.map(([a, y]) => {
    const light = new THREE.PointLight(AMBER, 7, 10, 1.2);
    light.position.set(...polar(a, WALL - 1.1, y));
    room.add(light);
    return { light, base: light.intensity };
  });
  // A warm up-light under the walkway at the doors' end, lighting the door-side flanks of the two
  // struts that flank it and the walkway's underside from the floor below, as the set's floor
  // lamps do (15, 20, 44). It sits under the grating, so the walkway's top takes none of it.
  const doorsEnd = new THREE.PointLight(AMBER, 6, 7.5, 1.2);
  doorsEnd.position.set(...polar(0, 4.6, -0.5));
  room.add(doorsEnd);
  pools.push({ light: doorsEnd, base: doorsEnd.intensity });
  skins(mats);
  const { leaf, engraved, near } = shell(room, fittings);
  tone.haze.value = scene.fog.color;
  const washed = [mats.ceiling, mats.under, mats.foam, mats.cream, mats.panel, mats.rib, mats.frame].map((material) => ({ material, base: material.color.clone() }));
  return {
    discs: [{ material: mats.lens, base: mats.lens.color.clone() }], glowing: [mats.panel, mats.rib, engraved].map((material) => ({ material, base: material.emissive.clone(), level: material.emissiveIntensity })), pools, washed, near,
    air: { light: air, level: AIR.console, t: null, sky: air.color.clone(), ground: air.groundColor.clone() },
    fog: scene.fog, haze: scene.fog.color.clone(),
    shine: 1, away: 0, wash: 0, last: null,
    mouth: { leaf, open: 0, held: 0, want: false, was: null },
  };
}

// The rusted bronze the doors' reveal, the plates down in the pit's trough and the console's base are made in.
function skins(mats) {
  const crust = crustSkin();
  for (const [material, color, glow, level] of [[mats.panel, plain ? '#DDB684' : '#D2AC78', '#A68452', 0.5], [mats.rib, plain ? '#8A7C62' : '#8E6E46', '#2C2418', 1]]) {
    Object.assign(material, { map: crust, bumpMap: crust, bumpScale: 2.2, emissiveMap: crust, emissiveIntensity: level, needsUpdate: true });
    material.color.set(color);
    material.emissive.set(glow);
  }
  metal(mats.panel, { grime: 0.25, chips: 0, relief: 0 });
  metal(mats.rib, { grime: 0.4, chips: 0.02, relief: 0 });
}

// How teal the room is meant to be: lit through the take-off, the vortex and orbit, and dying
// away as it lands home (25).
function washFor(drive) {
  const phase = drive.phase ?? 'docked';
  if (phase === 'lift' || phase === 'vortex' || phase === 'orbit' || phase === 'jump' || phase === 'drop') return 1;
  if (phase === 'land') return drive.outside === 'orbit' ? 1 : (drive.flight ?? 0);
  return 0;
}

// The lenses breathe slowly, band after band up the wall. In flight they swell and flicker with
// the rotor, dim to teal, and the room floods teal-cyan: the fill, the lenses, the struts, the wall
// and the dome, eased in over a second at take-off and out as it lands, hazed by the fog's colour
// and density. In orbit the amber sinks further. While the cloister bell rings the amber sinks so
// its red is seen. The console's lights knob sets the room's level, its bell sends a ring of light
// up the walls, and its pump fills the green pool under it, which deck.js lays under the platform.
const GREEN = new THREE.Color(FLIGHT);
const TEAL = new THREE.Color('#0C8466');
const LENS_TEAL = new THREE.Color('#1E7A64');
const SHADE = new THREE.Color('#0C5644');                // what the lit-flat surfaces sink to in the flood
const DEEP = new THREE.Color('#010604');
const HAZE = new THREE.Color('#06907A');                 // the saturated teal haze the room hangs in in flight (25)
const HOT = new THREE.Color(2.4, 1.75, 1.0);             // the lenses burn past white at the middle and amber at the rim (the target)
const EVEN = new THREE.Color(1, 1, 1);
const heat = new THREE.Color();
const tint = new THREE.Color();
export function idle(t, parts, drive = {}, all = {}) {
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  const desk = all?.console ?? {};
  const flight = drive.flight ?? 0;
  const phase = drive.phase ?? 'docked';
  const here = !drive.zone || drive.zone === 'console';
  const lift = phase === 'lift' ? 0.86 + 0.14 * Math.round(hash(Math.floor(t * 5))) : 1;
  const land = phase === 'land' ? 1 - 0.18 * flight * Math.round(hash(Math.floor(t * 7) + 0.5)) : 1;
  const flicker = lift * land;
  const sink = drive.cloister ? 0.7 : 1;
  const surge = 1 + 0.3 * flight * (0.65 + 0.35 * Math.sin(t * 4.2));
  parts.away += ((phase === 'orbit' ? 1 : 0) - parts.away) * Math.min(1, dt * 0.8);
  parts.wash += (washFor(drive) - parts.wash) * Math.min(1, dt * 2.2);
  const away = parts.away;
  const wash = parts.wash;
  const amber = (1 - 0.2 * away) * sink;
  const want = [1, 0.35, 1.7][desk.level ?? 0] ?? 1;
  parts.shine += (want - parts.shine) * Math.min(1, dt * 3);
  const shine = parts.shine;
  // The bell's ring: a band of light climbing the wall, band after band, then the dome, once.
  const rung = t - (desk.rang ?? -9);
  const ring = (band) => (rung >= 0 && rung < 1.6 ? 0.9 * Math.exp(-(((rung * 4 - band) / 0.7) ** 2)) : 0);
  parts.discs.forEach((disc, i) => {
    const level = (0.84 + 0.16 * Math.sin(t * 0.55 - i * 0.8)) * surge * flicker * amber * Math.min(1.3, shine);
    tint.copy(disc.base).lerp(LENS_TEAL, 0.85 * wash).multiplyScalar(level * (1 - 0.55 * wash));
    if (!plain) tint.multiply(heat.copy(HOT).lerp(EVEN, wash));
    const most = plain ? 1 : 2.6;
    disc.material.color.setRGB(Math.min(most, tint.r + ring(i)), Math.min(most, tint.g + ring(i) * 0.8), Math.min(most, tint.b + ring(i) * 0.5));
  });
  // What the shell, the coral and the cables are lit by (shell-light.js).
  tone.time.value = t;
  tone.amber.value = flicker * amber * Math.min(1.3, shine) * (1 + 0.12 * flight * Math.sin(t * 4.2));
  tone.rotor.value = (0.94 + 0.06 * Math.sin(t * 0.9)) * surge * flicker;
  tone.wash.value = wash;
  tone.ring.value = rung >= 0 && rung < 1.6 ? rung * 4 : -9;
  if (here) parts.near(drive.feet ?? null);
  for (const each of parts.glowing) {
    each.material.emissive.copy(each.base).lerp(TEAL, wash);
    each.material.emissiveIntensity = each.level * flicker * (0.75 + 0.25 * amber) * Math.min(1.4, shine) * (1 - 0.4 * wash);
  }
  // Everything else in the room takes the flood as well (25): the ceiling, ribs, collar and the
  // surfaces lit flat.
  for (const each of parts.washed) {
    each.material.color.copy(each.base).lerp(SHADE, 0.9 * wash);
  }
  parts.pools.forEach((pool, i) => {
    pool.light.intensity = pool.base * (0.9 + 0.1 * Math.sin(t * 0.7 + i)) * surge * flicker * amber * shine * (1 - 0.97 * wash);
  });
  // The teal under the console is deck.js's: its idle alone sets it.
  // The fill, eased between the console room's and the other rooms', and teal in flight.
  const air = parts.air;
  const level = here ? AIR.console * shine + (AIR.flight - AIR.console * shine) * wash : AIR.elsewhere;
  air.level += (level - air.level) * (air.t === null ? 1 : 1 - Math.exp(-Math.max(0, t - air.t) * AIR.ease));
  air.t = t;
  air.light.intensity = air.level * flicker * (0.85 + 0.15 * sink);
  air.light.color.copy(air.sky).lerp(GREEN, wash);
  air.light.groundColor.copy(air.ground).lerp(DEEP, wash);
  // The haze: the fog's colour turns saturated teal and its density rises, eased, in the console room.
  // The hidden leaf over the way into the corridors, which gives to feet pressed against it.
  mouthStep(parts.mouth, drive.where === 'room' || drive.where === undefined ? drive.feet ?? null : null, dt);
  parts.fog.color.copy(parts.haze).lerp(HAZE, wash);
  const mist = here ? FOG.rest + (FOG.flight - FOG.rest) * wash : FOG.rest;
  parts.fog.density += (mist - parts.fog.density) * Math.min(1, dt * 2.5);
  tone.thick.value = parts.fog.density;
}
