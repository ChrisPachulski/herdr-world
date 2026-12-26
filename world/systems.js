// The solar systems. Every space has one of its own, worked out from its seed by rule:
// the same seed always gives the same suns, the same sky, the same planet, moons and
// belt, on every machine, and no two seeds give the same system. Nothing is drawn by
// chance and nothing is written down.
//
// The rosters below are what the rules draw from. A new kind of star, world, moon or
// feature is one more entry in its roster (and, for a feature, one more drawer in
// cosmos.js). `custom` lays hand-made choices over what the rules made, for a system
// that should be unlike any they would make; fleet.json can carry one for a space.
//
// This file is read by the tests as well as by the page, so it imports nothing.

export function seedOf(string) {
  let h = 2166136261;
  for (let i = 0; i < string.length; i += 1) h = Math.imul(h ^ string.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Numbers from 0 to 1 that look like chance and are the same every time for one seed.
export function dice(seed) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The stars a system's suns are drawn from. size is how big it looks beside a yellow
// dwarf, light how strongly it lights the planet, weight how often it comes up.
export const STARS = [
  { kind: 'yellow dwarf', color: '#FFE2A8', size: 1, light: 1, weight: 5 },
  { kind: 'orange dwarf', color: '#FFB36B', size: 0.9, light: 0.9, weight: 4 },
  { kind: 'red dwarf', color: '#FF7A55', size: 0.65, light: 0.7, weight: 4 },
  { kind: 'red giant', color: '#FF5C38', size: 2.5, light: 1.05, weight: 2 },
  { kind: 'white star', color: '#F2F6FF', size: 1.15, light: 1.15, weight: 3 },
  { kind: 'blue giant', color: '#9FC2FF', size: 2, light: 1.3, weight: 2 },
  { kind: 'white dwarf', color: '#DCE8FF', size: 0.4, light: 0.55, weight: 1 },
];

// The worlds a system's planet is drawn from. kind is how its face is painted, hues the
// colours it may take (degrees, from and to), size how big it is beside a rocky world,
// ring how likely it is to wear one.
export const WORLDS = [
  { kind: 'banded', hues: [0, 360], size: 1.9, ring: 0.5, weight: 4 },
  { kind: 'storm', hues: [190, 290], size: 1.85, ring: 0.35, weight: 2 },
  { kind: 'ocean', hues: [170, 250], size: 1.8, ring: 0.08, weight: 4 },
  { kind: 'garden', hues: [80, 160], size: 1.8, ring: 0.08, weight: 3 },
  { kind: 'desert', hues: [12, 55], size: 1.7, ring: 0.12, weight: 3 },
  { kind: 'rocky', hues: [0, 360], size: 1.5, ring: 0.1, weight: 3 },
  { kind: 'ice', hues: [170, 310], size: 1.6, ring: 0.3, weight: 3 },
  { kind: 'lava', hues: [0, 55], size: 1.6, ring: 0.05, weight: 2 },
  { kind: 'haze', hues: [45, 140], size: 1.7, ring: 0.15, weight: 2 },
];

// What a moon may be made of.
export const MOONS = [
  { kind: 'rocky', hues: [0, 360], weight: 5 },
  { kind: 'ice', hues: [170, 300], weight: 3 },
  { kind: 'desert', hues: [10, 60], weight: 3 },
  { kind: 'lava', hues: [0, 50], weight: 1 },
];

// What else a system may hold. Each is made here, as plain numbers, and drawn by the
// drawer of the same name in cosmos.js. chance is how often a system has one.
export const FEATURES = [
  {
    id: 'belt',
    chance: 0.4,
    make: (rand) => ({ near: 2.2 + rand() * 0.15, wide: 0.28 + rand() * 0.22, rocks: 260 + Math.floor(rand() * 300), hue: Math.floor(rand() * 360), tilt: (rand() - 0.5) * 0.3 }),
  },
  {
    id: 'comet',
    chance: 0.25,
    make: (rand) => ({ dir: onSky(rand), hue: 170 + Math.floor(rand() * 60), long: 0.12 + rand() * 0.16, lean: rand() * Math.PI * 2 }),
  },
  {
    id: 'far world',
    chance: 0.35,
    make: (rand) => ({ dir: onSky(rand, 0.35), hue: Math.floor(rand() * 360), size: 0.35 + rand() * 0.6, ring: rand() < 0.35 }),
  },
];

// A direction on the sky, as a unit vector. `flat` keeps it near the horizon of the
// planet's own plane: 1 is anywhere, 0 is on it.
function onSky(rand, flat = 1) {
  const a = rand() * Math.PI * 2;
  const y = (rand() * 2 - 1) * flat;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}

function draw(rand, roster) {
  const total = roster.reduce((sum, entry) => sum + entry.weight, 0);
  let at = rand() * total;
  for (const entry of roster) {
    at -= entry.weight;
    if (at < 0) return entry;
  }
  return roster[roster.length - 1];
}

const within = (rand, [from, to]) => Math.floor(from + rand() * (to - from)) % 360;

// One sun of a system: a star from the roster, where it hangs on the sky and how far it is
// dimmed for standing behind another.
function sunOf(rand, dir, dim) {
  const star = draw(rand, STARS);
  return { kind: star.kind, color: star.color, size: star.size * (0.85 + rand() * 0.3), light: star.light * dim, dir };
}

// A space's whole system. `seed` is any string; `custom`, if given, is laid over the
// result: `suns` (a list of star kinds, or of whole suns) replaces the suns, `planet` and
// `sky` change the fields they name, `belt: false` or `ring: false` takes one away, and
// `features` adds more by id.
export function systemOf(seed, custom = null) {
  const rand = dice(seedOf(`system/${seed}`));
  // One sun most often, two fairly often, three now and then. The first is the one the
  // planet goes round; a second keeps close beside it, and a third hangs far off.
  const roll = rand();
  const count = roll < 0.55 ? 1 : roll < 0.87 ? 2 : 3;
  const first = onSky(rand, 0.3);
  const suns = [sunOf(rand, first, 1)];
  if (count > 1) {
    const turn = 0.16 + rand() * 0.24;
    const lift = (rand() - 0.5) * 0.3;
    const beside = [first[0] * Math.cos(turn) - first[2] * Math.sin(turn), first[1] + lift, first[0] * Math.sin(turn) + first[2] * Math.cos(turn)];
    const long = Math.hypot(...beside);
    suns.push(sunOf(rand, beside.map((v) => v / long), 0.6));
  }
  if (count > 2) suns.push({ ...sunOf(rand, onSky(rand, 0.8), 0.35), size: 0.3 + rand() * 0.25 });

  const sky = {
    stars: 1700 + Math.floor(rand() * 2300),
    hue: Math.floor(rand() * 360),                  // the tint most of its stars lean toward
    spread: 0.15 + rand() * 0.6,                    // how much their colours differ, 0 to 1
    band: { axis: onSky(rand), strength: rand() < 0.75 ? 0.25 + rand() * 0.5 : 0 },  // a milky band across it
    clouds: Array.from({ length: Math.floor(rand() * 4) }, () => ({ dir: onSky(rand), hue: Math.floor(rand() * 360), size: 0.5 + rand() * 0.9, glow: 0.1 + rand() * 0.16 })),
  };

  const world = draw(rand, WORLDS);
  const planet = {
    kind: world.kind,
    hue: within(rand, world.hues),
    seed: `planet/${seed}`,
    radius: Math.round(800 * world.size * (0.9 + rand() * 0.25)),
    tilt: (rand() - 0.5) * 0.7,
    spin: 0.006 + rand() * 0.012,                   // radians a second
    ring: rand() < world.ring ? { near: 1.85 + rand() * 0.12, far: 2.4 + rand() * 0.35, hue: Math.floor(rand() * 360), lean: (rand() - 0.5) * 0.5 } : null,
  };

  const features = [];
  for (const feature of FEATURES) {
    const mine = dice(seedOf(`${feature.id}/${seed}`));
    if (mine() < feature.chance) features.push({ id: feature.id, ...feature.make(mine) });
  }
  // A belt and a ring would lie in the same place: a ringed planet keeps its ring.
  const system = {
    seed,
    suns,
    sky,
    planet,
    features: features.filter((feature) => !(feature.id === 'belt' && planet.ring)),
    path: { lean: (rand() - 0.5) * 0.36, turn: rand() * Math.PI * 2 },  // the plane the ship circles in
  };
  return custom ? tailor(system, custom) : system;
}

// Where a space's system comes from: the world off the galaxy map its owner keeps for it (`home`, that
// world's number), or else its own seed, with any hand-made choices the fleet file lays over it.
export const skyOf = (machine, workspace) => (Number.isInteger(workspace.home)
  ? { seed: `galaxy/${workspace.home}`, custom: null }
  : { seed: `${machine}/${workspace.system ?? workspace.label.trim().toLowerCase()}`, custom: workspace.custom ?? null });

function tailor(system, custom) {
  const out = { ...system };
  if (Array.isArray(custom.suns) && custom.suns.length) {
    const rand = dice(seedOf(`custom suns/${system.seed}`));
    out.suns = custom.suns.slice(0, 3).map((entry, i) => {
      const asked = typeof entry === 'string' ? { kind: entry } : entry ?? {};
      const star = STARS.find((item) => item.kind === asked.kind) ?? STARS[0];
      const base = system.suns[i] ?? { ...sunOf(rand, onSky(rand, 0.6), 0.5) };
      return { ...base, kind: star.kind, color: star.color, size: star.size, ...asked };
    });
  }
  if (custom.planet) out.planet = { ...system.planet, ...custom.planet };
  if (custom.sky) out.sky = { ...system.sky, ...custom.sky };
  if (custom.ring === false) out.planet = { ...out.planet, ring: null };
  out.features = system.features.filter((feature) => custom[feature.id] !== false);
  for (const extra of custom.features ?? []) {
    const feature = FEATURES.find((item) => item.id === (extra.id ?? extra));
    if (feature) out.features.push({ id: feature.id, ...feature.make(dice(seedOf(`custom ${feature.id}/${system.seed}`))), ...(typeof extra === 'object' ? extra : {}) });
  }
  return out;
}

// The moon a system gives its nth extra session, counting from 0. Moons lie further out
// one after another, each on a path of its own, and go round more slowly the further out:
// as Kepler has it, the time round grows as the distance to the power 1.5.
export function moonOf(system, n) {
  const rand = dice(seedOf(`moon ${n}/${system.seed}`));
  const sort = draw(rand, MOONS);
  const r = system.planet.radius;
  const kind = sort.kind;
  const hue = within(rand, sort.hues);
  const radius = Math.round(r * (0.13 + rand() * 0.1));
  const far = Math.round(r * (3.2 + n * 0.72 + rand() * 0.2));
  return {
    kind,
    hue,
    seed: `moon ${n}/${system.seed}`,
    radius,
    far,
    rate: 0.011 * ((r * 3.3) / far) ** 1.5,          // radians a second round the planet
    lean: (rand() - 0.5) * 0.4,
    turn: rand() * Math.PI * 2,
    phase: rand() * Math.PI * 2,
  };
}

// The clock every sky goes by, the hangar's, a voyage's and those of a ship's own windows, in
// seconds: the time of day itself, so that every machine shows the same sky at the same moment.
export const clock = () => Date.now() / 1000;

// A planet's year about its suns, in seconds. The other bodies of its sky take what their own
// distance from the suns gives them, counted from the planet's as Kepler has it.
export const YEAR = 1500;
export const yearAt = (a) => YEAR * a ** 1.5;
const FAR_SUN = 7;                                  // a third sun's distance, in the planet's own distances from its suns

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));
const turned = (v, n, angle) => add(add(v.map((x) => x * Math.cos(angle)), cross(n, v), Math.sin(angle)), n, dot(n, v) * (1 - Math.cos(angle)));   // v turned about n

// What goes round in a system's sky, worked out once: returns `at(seconds)`, where each of it is
// at that time of the clock, seen from the planet. At 0 all of it is where the system says.
//   suns   a direction for each: one stays in the middle; a close pair goes round its common
//          middle; a third goes round them both, far out
//   far    for a far world: { dir, off, sun } its direction, how far off it is and which way its suns lie
//   comet  { dir, off, tail(k) }: its direction, how far off it is, and the direction of the point a share k down its
//          tail, which streams away from the suns
// Distances are in the planet's own from its suns.
export function orrery(system) {
  const lit = system.suns.map((sun) => sun.dir);
  const pair = lit.length > 1;
  const weight = pair ? system.suns[1].light / (system.suns[0].light + system.suns[1].light) : 0;
  const middle = unit(pair ? add(lit[0].map((v) => v * (1 - weight)), lit[1], weight) : lit[0]);   // from the planet to the suns' middle
  const up = unit(add([0, 1, 0], middle, -middle[1]));                                              // square to the planet's orbit
  const home = (seconds) => turned(middle, up, (2 * Math.PI * (seconds % YEAR)) / YEAR);           // to the suns' middle, now
  // The pair, at its widest at 0, going round the same way as everything else.
  const apart = pair ? add(add(lit[1], lit[0], -1), middle, -dot(add(lit[1], lit[0], -1), middle)) : [0, 0, 0];
  const pole = pair ? unit(add(up, unit(apart), -dot(up, unit(apart)))) : up;
  // From the suns to a body seen toward `dir` from the planet at 0 that is `a` from them.
  const outTo = (dir, a) => { const b = dot(dir, middle); return add(dir.map((v) => v * (b + Math.sqrt(b * b + a * a - 1))), middle, -1); };
  const poleOf = (at) => unit(add(up, unit(at), -dot(up, unit(at))));
  const third = lit[2] ? outTo(lit[2], FAR_SUN) : null;
  const worlds = system.features.filter((feature) => feature.id === 'far world').map((feature) => {
    const a = 1.7 + (feature.hue % 90) / 100;
    const at = outTo(unit(feature.dir), a);
    return { a, at, pole: poleOf(at) };
  });
  const comets = system.features.filter((feature) => feature.id === 'comet').map((feature) => {
    const e = 0.5;
    const a = 1.3;
    const near = 2.1;                                // how far round from its closest it is at 0, falling in
    const at = outTo(unit(feature.dir), (a * (1 - e * e)) / (1 + e * Math.cos(near)));
    const pole = turned(poleOf(at), unit(at), 0.7 * Math.sin(feature.lean));
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(-near / 2));
    return { a, e, pole, closest: turned(unit(at), pole, near), mean: E - e * Math.sin(E), long: feature.long };
  });
  const seen = (out, sun) => { const to = add(out, sun); return { dir: unit(to), off: Math.hypot(...to) }; };
  const round = (at, pole, seconds, period) => turned(at, pole, (2 * Math.PI * (seconds % period)) / period);
  return {
    years: { pair: pair ? yearAt(Math.hypot(...apart)) : null, third: third ? yearAt(FAR_SUN) : null, far: worlds.map(({ a }) => yearAt(a)), comet: comets.map(({ a }) => yearAt(a)) },
    at(seconds) {
      const sun = home(seconds);
      const swing = pair ? round(apart, pole, seconds, yearAt(Math.hypot(...apart))) : apart;
      const suns = lit.map((_, i) => unit(i === 2 ? add(round(third, poleOf(third), seconds, yearAt(FAR_SUN)), sun) : add(sun, swing, i ? 1 - weight : -weight)));
      return {
        suns,
        far: worlds.map(({ a, at, pole: n }) => {
          const out = round(at, n, seconds, yearAt(a));
          return { ...seen(out, sun), sun: unit(out.map((v) => -v)) };
        }),
        comet: comets.map(({ a, e, pole: n, closest, mean, long }) => {
          const period = yearAt(a);
          const M = mean + 2 * Math.PI * ((seconds % period) / period);
          let E = M;
          for (let i = 0; i < 14; i += 1) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
          const r = a * (1 - e * Math.cos(E));
          const out = turned(closest, n, 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))).map((v) => v * r);
          return { ...seen(out, sun), tail: (k) => seen(out.map((v) => v * (1 + (k * long * 3) / r)), sun).dir };
        }),
      };
    },
  };
}

// Paint a world's whole surface on a canvas twice as wide as it is tall, the way a map of
// a globe is laid out. Anything near the left or right edge is drawn again on the other
// side so the seam does not show. `body` gives kind, hue and seed.
export function paintWorld(g, w, h, body) {
  const rand = dice(seedOf(body.seed));
  const hue = body.hue;
  const tone = (shift, sat, light, alpha = 1) => `hsla(${(hue + shift + 360) % 360}, ${sat}%, ${light}%, ${alpha})`;
  const wrapped = (x, paint) => {
    for (const dx of [-w, 0, w]) paint(x + dx);
  };
  const blob = (x, y, r, color, parts = 7) => {
    g.fillStyle = color;
    for (let i = 0; i < parts; i += 1) {
      const px = x + (rand() * 2 - 1) * r;
      const py = y + (rand() * 2 - 1) * r * 0.6;
      const pr = r * (0.35 + rand() * 0.5);
      wrapped(px, (at) => {
        g.beginPath();
        g.ellipse(at, py, pr * 1.3, pr, 0, 0, 7);
        g.fill();
      });
    }
  };
  const caps = (color, depth) => {
    g.fillStyle = color;
    for (const top of [true, false]) {
      g.beginPath();
      g.moveTo(0, top ? 0 : h);
      for (let x = 0; x <= w; x += w / 48) g.lineTo(x, (top ? 1 : -1) * h * depth * (0.75 + 0.25 * Math.sin((x / w) * Math.PI * 6 + (top ? 0 : 2))) + (top ? 0 : h));
      g.lineTo(w, top ? 0 : h);
      g.closePath();
      g.fill();
    }
  };
  const cracks = (color, count, width) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    for (let i = 0; i < count; i += 1) {
      const x = rand() * w;
      const y = h * (0.12 + rand() * 0.76);
      const walk = dice(seedOf(`${body.seed}${i}`));
      const steps = Array.from({ length: 9 }, () => [(walk() * 2 - 1) * w * 0.05, (walk() * 2 - 1) * h * 0.07]);
      wrapped(0, (dx) => {
        g.beginPath();
        g.moveTo(x + dx, y);
        let cx = x;
        let cy = y;
        for (const [sx, sy] of steps) {
          cx += sx;
          cy += sy;
          g.lineTo(cx + dx, cy);
        }
        g.stroke();
      });
    }
  };
  const bands = (count, paint) => {
    for (let i = 0; i < count; i += 1) {
      g.fillStyle = paint(i);
      g.fillRect(0, (i * h) / count - 1, w, h / count + 2);
    }
  };
  const craters = (count) => {
    for (let i = 0; i < count; i += 1) {
      const x = rand() * w;
      const y = h * (0.06 + rand() * 0.88);
      const r = h * (0.008 + rand() * 0.035);
      wrapped(x, (at) => {
        g.fillStyle = tone(0, 12, 24, 0.8);
        g.beginPath();
        g.ellipse(at, y, r * 1.25, r, 0, 0, 7);
        g.fill();
        g.strokeStyle = tone(0, 14, 70, 0.7);
        g.lineWidth = Math.max(1, r * 0.22);
        g.beginPath();
        g.ellipse(at, y, r * 1.25, r, 0, Math.PI * 0.9, Math.PI * 1.9);
        g.stroke();
      });
    }
  };

  if (body.kind === 'banded') {
    bands(16, (i) => tone(i % 3 === 0 ? 14 : i % 3 === 1 ? -10 : 0, 38 + rand() * 30, i % 2 ? 62 - rand() * 10 : 34 + rand() * 12));
    g.globalAlpha = 0.55;
    for (let i = 0; i < 26; i += 1) blob(rand() * w, h * (0.1 + rand() * 0.8), h * (0.015 + rand() * 0.03), tone(rand() * 30 - 15, 45, 30 + rand() * 45), 3);
    g.globalAlpha = 1;
    blob(w * (0.2 + rand() * 0.6), h * (0.35 + rand() * 0.3), h * 0.07, tone(-25, 70, 40), 5);
  } else if (body.kind === 'storm') {
    bands(22, (i) => tone(i % 2 ? 8 : -8, 30 + rand() * 25, 14 + rand() * 16));
    g.globalAlpha = 0.6;
    for (let i = 0; i < 34; i += 1) blob(rand() * w, h * (0.08 + rand() * 0.84), h * (0.02 + rand() * 0.04), tone(rand() * 40 - 20, 40, 26 + rand() * 22), 4);
    g.globalAlpha = 1;
    // Storm heads: pale whorls, the largest with a bright eye.
    for (let i = 0; i < 7; i += 1) {
      const x = rand() * w;
      const y = h * (0.2 + rand() * 0.6);
      const r = h * (0.03 + rand() * 0.05);
      blob(x, y, r, tone(20, 30, 72, 0.5), 6);
      blob(x, y, r * 0.35, tone(40, 60, 90, 0.9), 3);
    }
  } else if (body.kind === 'rocky') {
    g.fillStyle = tone(0, 14, 44);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i += 1) blob(rand() * w, rand() * h, h * (0.04 + rand() * 0.08), tone(rand() * 20 - 10, 12, 30 + rand() * 28, 0.5), 4);
    craters(70);
  } else if (body.kind === 'ocean') {
    g.fillStyle = tone(0, 62, 36);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i += 1) blob(rand() * w, h * (0.2 + rand() * 0.6), h * (0.06 + rand() * 0.09), tone(-90 + rand() * 30, 38, 34 + rand() * 14), 9);
    for (let i = 0; i < 6; i += 1) blob(rand() * w, h * (0.2 + rand() * 0.6), h * 0.03, tone(-140, 40, 62, 0.8), 4);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 22; i += 1) blob(rand() * w, h * (0.12 + rand() * 0.76), h * (0.012 + rand() * 0.02), 'rgba(255,255,255,0.9)', 6);
    g.globalAlpha = 1;
    caps('rgba(244,250,255,0.95)', 0.1);
  } else if (body.kind === 'garden') {
    // Seas, with wide green continents, darker forest on them and cloud over all.
    g.fillStyle = `hsl(${(hue + 95) % 360}, 55%, 30%)`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i += 1) blob(rand() * w, h * (0.18 + rand() * 0.64), h * (0.09 + rand() * 0.1), tone(rand() * 20 - 10, 42, 36 + rand() * 12), 10);
    for (let i = 0; i < 26; i += 1) blob(rand() * w, h * (0.2 + rand() * 0.6), h * (0.02 + rand() * 0.04), tone(rand() * 24 - 4, 50, 20 + rand() * 12, 0.8), 5);
    for (let i = 0; i < 8; i += 1) blob(rand() * w, h * (0.25 + rand() * 0.5), h * 0.025, tone(-60, 45, 58, 0.7), 4);
    g.globalAlpha = 0.55;
    for (let i = 0; i < 28; i += 1) blob(rand() * w, h * (0.1 + rand() * 0.8), h * (0.012 + rand() * 0.024), 'rgba(255,255,255,0.9)', 6);
    g.globalAlpha = 1;
    caps('rgba(244,250,255,0.9)', 0.07);
  } else if (body.kind === 'ice') {
    g.fillStyle = tone(0, 34, 80);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i += 1) blob(rand() * w, rand() * h, h * (0.05 + rand() * 0.08), tone(rand() * 30 - 15, 40, 66 + rand() * 20, 0.6), 4);
    cracks(tone(20, 55, 38, 0.8), 26, Math.max(1.5, h * 0.006));
    caps('rgba(255,255,255,0.95)', 0.16);
  } else if (body.kind === 'lava') {
    g.fillStyle = '#1B1412';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i += 1) blob(rand() * w, rand() * h, h * (0.05 + rand() * 0.08), `hsla(${hue}, 20%, ${9 + rand() * 10}%, 0.8)`, 4);
    cracks(tone(0, 100, 46, 0.55), 30, Math.max(4, h * 0.02));
    cracks(tone(22, 100, 68, 1), 30, Math.max(1.5, h * 0.007));
    for (let i = 0; i < 9; i += 1) blob(rand() * w, h * (0.15 + rand() * 0.7), h * 0.022, tone(18, 100, 62, 0.9), 3);
  } else if (body.kind === 'haze') {
    // A thick sky with nothing of the ground showing: soft bands and long smears.
    bands(9, (i) => tone(i % 2 ? 10 : -6, 46 + rand() * 20, 46 + rand() * 18));
    g.globalAlpha = 0.4;
    for (let i = 0; i < 40; i += 1) {
      g.fillStyle = tone(rand() * 30 - 15, 50, 40 + rand() * 34);
      const y = h * rand();
      wrapped(rand() * w, (at) => {
        g.beginPath();
        g.ellipse(at, y, w * (0.05 + rand() * 0.02), h * 0.012, 0, 0, 7);
        g.fill();
      });
    }
    g.globalAlpha = 1;
  } else {
    g.fillStyle = tone(0, 46, 54);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i += 1) {
      g.fillStyle = tone(rand() * 16 - 8, 40 + rand() * 20, 42 + rand() * 26, 0.55);
      g.fillRect(0, h * rand(), w, h * (0.01 + rand() * 0.03));
    }
    for (let i = 0; i < 22; i += 1) blob(rand() * w, h * (0.1 + rand() * 0.8), h * (0.04 + rand() * 0.07), tone(rand() * 20 - 10, 44, 38 + rand() * 30, 0.5), 5);
    cracks(tone(-8, 50, 22, 0.75), 12, Math.max(2, h * 0.008));
  }
}
