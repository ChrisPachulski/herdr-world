// The observatory, behind its sonic door (kit.js has the room's coordinates): out of a low dark passage
// and through a tall arch into a drum of walnut and sea green eleven metres across, a stair round
// its wall to a ring gallery, and over it a great painted dome whose slit lets the moon in. In its
// middle an equatorial refractor six metres long follows the sky by clockwork, and shows what it
// sees on a ground glass at its eyepiece. observatory-plan.js has its measures, observatory-light.js
// its light, observatory-parts.js its shapes and finishes; its books are the ship's (books.js).
import { THREE, std, basic, canvasTex, shadows, FLOOR_UP, FRONT } from './kit.js';
import { LOBBY } from '../../plan.js';
import { roundel } from '../../kit.js';
import { TAU, hash, slab, board, swept, bar, bent, hoop, dial, gear, stack, rolled, roll, engrave, star, hemispheres, greenGlass, bankers, heavenly, HEAVEN, SERIF } from './starry.js';
import { clockCase, orrery, suns } from './observatory-suns.js';
import { DRUM, MOUTH, PORCH, LOFT, FLIGHT, WINDOW, SCOPE, CASE, STANDING, spot } from './observatory-plan.js';
import { lighting, DOME, SLIT, MOON, DRAWN, moonAt } from './observatory-light.js';
import { clock, worldsAt } from './orbits.js';
import { RAD, lathe, sector, curtain, aimed, finishes } from './observatory-parts.js';
import { others, logged, stone, STONES, platebox, eyepiece, sextant, astrolabe } from './observatory-own.js';
import { wainscot, worldsWall } from './observatory-walls.js';
import { stairChest, CHESTLAMP } from './observatory-chest.js';
import { carpets } from './observatory-carpets.js';
import { nest, deskwork, platerack, windowSeat, regulator, lofted, cushion, coathooks } from './observatory-night.js';
import { moulded, run, drawer, held, starry as rayed } from './starcharts-parts.js';
import { stock } from '../../books.js';
import { shine, shineOn } from '../../self.js';

const R = DRUM.r;
const CLIMB = LOFT.y / (FLIGHT.foot - FLIGHT.head);   // the stair's rise to a degree
const sloped = (a) => LOFT.y * Math.min(1, Math.max(0, (FLIGHT.foot - a) / (FLIGHT.foot - FLIGHT.head)));
// The dome's turn that brings its slit over the telescope's nose; there is 0.21 to spare either way
// before the slit's edge comes to the tube, and the wheel and the clockwork together keep within it.
const FACING = 0.219;
const X = (a) => (180 - a) * RAD * R;                 // where a bearing falls along the bent wall
const on = (r, a, y = 0) => [r * Math.sin(a * RAD), y, r * Math.cos(a * RAD)];   // a point of the drum
const inRoom = ([x, y, z]) => [x + DRUM.x, y, z - DRUM.d];
const CASES = [6, 24, 42, 114, 132];             // the middles of the bookcases
const PIERS = [-3, 15, 33, 51, 105, 123, 141, 177];

export function build(ctx) {
  const { room, plain } = ctx;
  const now = { value: 0 };
  const sky = heavenly(ctx, now, plain ? 1 : 2);
  const swirl = sky.uniforms.swirl;
  const lamp = (r, a, y) => inRoom(on(r, a, y));
  const light = lighting(ctx, {
    now, swirl,
    lamps: [
      { at: lamp(4.95, 85, 1.16), color: '#FFD296', power: 6.5, reach: 1.1 },            // the desk's lamp
      { at: lamp(4.7, 24, 2.62), color: '#FFC47E', power: 7.0, reach: 1.5 },            // under the gallery, over the books on the right
      { at: lamp(4.7, 124, 2.62), color: '#FFC47E', power: 7.0, reach: 1.5 },           // and on the far side
      { at: lamp(5.0, WINDOW.a, 1.75), color: '#8E9CF0', power: 2.6, reach: 1.5 },            // the sky in the round window
      { at: lamp(3.9, FLIGHT.foot, 1.62), color: '#FFCB88', power: 5.0, reach: 1.4 },            // the lantern on the stair's newel
      { at: lamp(5.05, 78, 4.35), color: '#FFD296', power: 4.6, reach: 1.2 },            // the orrery's sun
      { at: [0.35, 3.15, -3.5], color: '#FFC684', power: 5.0, reach: 1.6 },              // the star hung in the porch
      { at: [DRUM.x + 0.1, 1.3, -6.72], color: '#FFB662', power: 3.6, reach: 0.9 },     // the driving clock's own lamp
      { at: lamp(CHESTLAMP.r, CHESTLAMP.a, CHESTLAMP.y - 0.02), color: '#FFCE8C', power: 7.5, reach: 1.15 },   // the lamp on the stair's string, over the chest
      { at: [PORCH.left + 0.5, 2.68, -4.0], color: '#FFB45C', power: 4.2, reach: 1.1 },   // the sun on the porch's wall
      { at: lamp(4.98, -15, 1.5), color: '#FFE6BE', power: 4.4, reach: 0.8 },   // the lit pane behind the glass plates
    ],
    moonlight: new THREE.Color('#C6D4FF').multiplyScalar(2.7),
    cove: new THREE.Color('#FFCB94').multiplyScalar(1.9),
    above: '#3E445E', below: '#423328',
  });
  const f = finishes(light, plain), own = others(light);
  const drum = new THREE.Group();
  drum.position.set(DRUM.x, 0, -DRUM.d);
  room.add(drum);
  const pile = stack(drum), wall = pile.round(0, R);
  const porch = stack(room);
  const soft = shadows(drum);
  const kit = { ctx, room, drum, pile, wall, porch, soft, f, own, light, now, sky, swirl, plain };
  kit.glow = basic('#FFE2A8');
  kit.scale = (words, marks, w = 2048) => light(Object.assign(std('#FFFFFF', { rough: 0.28, metal: 0.55, flat: false }), { map: canvasTex(w, 64, (pen, wide, h) => graduated(pen, wide, h, words, marks)) }));

  const worlds = walls(kit);
  const laid = floors(kit);
  gallery(kit);
  flight(kit);
  const dome = roof(kit);
  const scope = telescope(kit);
  cases(kit);
  stairChest(kit);
  carpets(kit);
  const view = outlook(kit);
  windowSeat(kit);
  desk(kit);
  stool(kit);
  watcher(kit);
  const ringed = spheres(kit);
  const ticking = instruments(kit);
  const above = upstairs(kit);

  // Everywhere the eye can be, so that what turns its back on all of it is left out.
  const eyes = [];
  for (let k = 0; k < 20; k += 1) for (const [r, y] of [[4.86, 1.7], [4.86, 1.0], [2.2, 1.7], [4.3, 4.8], [4.95, 4.8]]) eyes.push(on(r, k * 18, y));
  for (const a of [-128, -145, -160, -173]) for (const r of [4.3, 5.2]) eyes.push(on(r, a, sloped(a) + 1.7));
  for (const [x, z] of [[-0.6, -2.2], [1.4, -2.4], [0, -0.4], [0, -4.5]]) eyes.push([x - DRUM.x, 1.7, z + DRUM.d]);
  pile.done(eyes);
  porch.done([...eyes.filter((_, k) => k % 3 === 0).map(([x, y, z]) => [x + DRUM.x, y, z - DRUM.d]), ...[-0.6, 0, 0.6, 1.4].flatMap((x) => [-0.4, -1.6, -2.4, -3.4, -4.6].flatMap((z) => (Math.abs(x) > 0.65 && z > -2 ? [] : [1.0, 1.7].map((y) => [x, y, z]))))]);
  soft.done();
  const motes = plain ? null : dust(kit);
  // Whoever walks here is in the polish of the boards and the sky's plates, and in the dark of the round window.
  const lit = { sky: '#5A6488', side: '#5C4630', ground: '#3A2A1C', strong: 1.4 };
  shineOn(drum, laid, { level: FLOOR_UP, run: ctx.c.in, strong: 0.8, edge: 0.85, soft: 0.02, broken: 0.4, reach: 3, light: lit });
  const [out, down] = [Math.sin(WINDOW.a * RAD), Math.cos(WINDOW.a * RAD)], [inX, inZ] = ctx.c.in, off = R - 0.12;   // the pane is bent with the wall
  drum.traverse((one) => {
    if (one.isMesh && one.material === view) shine(one, { strong: 0.32, edge: 0.7, soft: 0, reach: 4, light: lit, normal: [inZ * out + inX * down, 0, inZ * down - inX * out], at: (put) => put.set(out * off, WINDOW.y, down * off).applyMatrix4(drum.matrixWorld) });
  });

  return {
    idle(t, drive = {}) {
      now.value = clock(t, drive);
      moonAt(now.value);
      dome.move(t, above.steer(t, drive));
      ringed(t);
      worlds(t);
      ticking(t);
      scope.move(t, drive);
      motes?.(t);
    },
  };
}

///////////////
// The passage, the porch and the drum's walls
///////////////

// A plain face w by h, its uv in metres, in `cuts` strips so that it bends with the wall.
const face2 = (w, h, cuts = 1) => { const g = new THREE.PlaneGeometry(w, h, cuts, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; };
const archY = (a) => { const u = (a - (MOUTH.from + MOUTH.to) / 2) / ((MOUTH.to - MOUTH.from) / 2); return MOUTH.spring + (MOUTH.crown - MOUTH.spring) * Math.sqrt(Math.max(0, 1 - u * u)); };

function walls(kit) {
  const { ctx, wall, pile, porch, f, light } = kit;
  const w = ctx.c.w, t = ctx.c.t, low = 2.7, front = PORCH.front;
  // The throat, and the passage: walnut to a rail, sea green over it, a dark ceiling.
  const leaf = (x, z0, z1, high, side, mat = f.dark) => porch.put(mat, slab(Math.abs(z0 - z1), high, 0.02, 0.004), [x + side * 0.02, high / 2, (z0 + z1) / 2], [0, (-side * Math.PI) / 2, 0]);
  for (const s of [-1, 1]) {
    leaf((s * w) / 2, 0.02, -FRONT, t, s);
    leaf(s * LOBBY, -FRONT, -front, low, s, f.lime);
    const run = front - FRONT, z = -(front + FRONT) / 2;
    const side = porch.on([s * LOBBY, 0, z], [0, (-s * Math.PI) / 2, 0]);
    wainscot(side, kit, run, 2, s < 0 ? 2 : 19);
    side.put(f.walnut, slab(run, 0.1, 0.05, 0.03, 1, true), [0, low - 0.05, 0]);
    porch.put(f.dark, slab(LOBBY - w / 2, low, 0.03, 0.01), [(s * (LOBBY + w / 2)) / 2, low / 2, -FRONT + 0.005], [0, Math.PI, 0]);
    porch.put(f.walnut, slab(0.1, t + 0.05, 0.03, 0.012), [s * (w / 2 + 0.05), (t + 0.05) / 2, -FRONT - 0.01], [0, Math.PI, 0]);
  }
  porch.put(f.dark, slab(w, FRONT + 0.02, 0.01, 0.002, 1, true).rotateX(Math.PI / 2), [0, t + 0.01, -FRONT / 2]);
  porch.put(f.dark, slab(w + 0.2, low - t, 0.03, 0.01, 1, true), [0, (low + t) / 2, -FRONT + 0.005], [0, Math.PI, 0]);
  porch.put(f.walnut, slab(w + 0.3, 0.12, 0.07, 0.03, 1, true), [0, t + 0.06, -FRONT - 0.02], [0, Math.PI, 0]);
  porch.put(f.night, slab(2 * LOBBY, front - FRONT, 0.01, 0.002).rotateX(Math.PI / 2), [0, low + 0.01, -(front + FRONT) / 2]);

  // The porch: the corner between the passage and the drum, tall, green over a walnut dado.
  const face = (x0, x1, y0, y1, z, turn, mat = f.lime) => porch.put(mat, new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, 0, 0), [turn ? z : 0, (y0 + y1) / 2, turn ? 0 : z], [0, turn || Math.PI, 0]);
  const sheet = (at, long, y0, y1, turn, mat = f.lime) => { const g = new THREE.PlaneGeometry(long, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * long, uv.getY(i) * (y1 - y0) + y0); porch.put(mat, g, [at[0], (y0 + y1) / 2, at[1]], [0, turn, 0]); };
  const deep = 6.32 - front, tall = PORCH.tall;
  sheet([PORCH.left, -(front + deep / 2)], deep, 0, tall, Math.PI / 2);
  sheet([PORCH.right, -(front + 0.3)], 0.6, 0, tall, -Math.PI / 2);
  sheet([(PORCH.left - LOBBY) / 2, -front], Math.abs(PORCH.left + LOBBY), 0, tall, Math.PI);
  sheet([(PORCH.right + LOBBY) / 2, -front], PORCH.right - LOBBY, 0, tall, Math.PI);
  sheet([0, -front], 2 * LOBBY, low, tall, Math.PI);
  const roofed = new THREE.Shape([[PORCH.left, front], [PORCH.right, front]].map((p) => new THREE.Vector2(...p)));
  for (let k = 0; k <= 12; k += 1) { const a = MOUTH.to + 3 + ((MOUTH.from - 4 - MOUTH.to - 3) * k) / 12, [x, d] = spot(R + 0.2, a); roofed.lineTo(Math.min(PORCH.right, Math.max(PORCH.left, x)), d); }
  porch.put(f.night, new THREE.ShapeGeometry(roofed).rotateX(Math.PI / 2).scale(1, 1, -1).scale(1, 1, 1), [0, tall + 0.001, 0]);
  const dado = porch.on([PORCH.left, 0, -(front + deep / 2)], [0, Math.PI / 2, 0]);
  wainscot(dado, kit, deep, 6, 4);
  dado.put(f.walnut, slab(deep, 0.14, 0.07, 0.05, 1, true), [0, tall - 0.07, 0]);
  porch.put(f.walnut, slab(PORCH.right - PORCH.left, 0.14, 0.07, 0.05, 1, true), [(PORCH.left + PORCH.right) / 2, tall - 0.07, -front], [0, Math.PI, 0]);
  // The ship's own lamps in its long wall, about a sun and its worlds (observatory-walls.js), and a star of glass hung from its ceiling.
  const worlds = worldsWall(kit, dado, deep);
  const star3 = porch.on([0.35, 3.15, -3.5]), hot = basic('#FFFFFF');
  hot.vertexColors = true;
  const ways = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set();
  for (let i = 0; i < ways.count; i += 1) { const v = [ways.getX(i), ways.getY(i), ways.getZ(i)], key = v.map((q) => q.toFixed(2)).join(); if (seen.has(key)) continue; seen.add(key); for (let j = 0; j < 5; j += 1) star3.put(hot, new THREE.ConeGeometry(0.062, 0.2, 1, 1, true, (j / 5) * TAU, TAU / 5).translate(0, 0.13, 0), [0, 0, 0], aimed(v, Math.abs(v[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1]), 1, ['#FFE9B8', '#F2A848', '#FFCB78', '#C87428', '#FFDB98'][j]); }
  star3.put(f.brass, bar([0, 0, 0], [0, tall - 3.15, 0], 0.005, 6));
  // Round the passage's mouth, from the porch.
  for (const s of [-1, 1]) if (s > 0) porch.put(f.walnut, slab(0.14, low + 0.1, 0.05, 0.018), [s * (LOBBY + 0.07), (low + 0.1) / 2, -front], [0, Math.PI, 0]);
  porch.put(f.walnut, slab(2 * LOBBY + 0.16, 0.16, 0.07, 0.03, 1, true), [0.04, low + 0.08, -front], [0, Math.PI, 0]);
  porch.put(f.brass, slab(2 * LOBBY + 0.16, 0.014, 0.08, 0.005, 1, true), [0.04, low + 0.165, -front], [0, Math.PI, 0]);
  // The outer face of the drum over the arch, as it is seen from the passage.
  const outer = R + 0.24;
  pile.put(f.lime, curtain(outer, MOUTH.from - 6, MOUTH.to + 4, (a) => (a < MOUTH.from || a > MOUTH.to ? 0 : archY(a)), tall, { out: true, segs: 38 }));

  // The arch itself: its lining and a carved band round it on either face.
  const mid = (MOUTH.from + MOUTH.to) / 2, half = (MOUTH.to - MOUTH.from) / 2;
  const stations = (r, s) => {
    const all = [];
    const put = (a, y, sx, sy) => all.push({ at: on(r, a, y), side: [Math.cos(a * RAD) * sx, sy, -Math.sin(a * RAD) * sx], out: [-Math.sin(a * RAD) * s, 0, -Math.cos(a * RAD) * s] });
    for (const y of [0, 1.5]) put(MOUTH.from, y, -1, 0);
    for (let k = 0; k <= 26; k += 1) {
      const v = Math.PI * (1 - k / 26), a = mid + half * Math.cos(v), h = MOUTH.crown - MOUTH.spring, wide = half * RAD * R;
      const nx = Math.cos(v) / wide, ny = Math.sin(v) / h, l = Math.hypot(nx, ny);
      put(a, MOUTH.spring + h * Math.sin(v), nx / l, ny / l);
    }
    for (const y of [1.5, 0]) put(MOUTH.to, y, 1, 0);
    return all;
  };
  pile.put(f.walnut, swept(stations(R, 1), [[0, -0.12], [0, 0.03], [0.03, 0.06], [0.05, 0.05], [0.13, 0.045], [0.15, 0.075], [0.19, 0.075], [0.21, 0]].reverse(), false));
  pile.put(f.brass, swept(stations(R, 1), [[0.052, 0.045], [0.056, 0.064], [0.072, 0.064], [0.076, 0.045]].reverse(), false));
  pile.put(f.walnut, swept(stations(outer, -1), [[0, -0.13], [0, 0.03], [0.04, 0.06], [0.17, 0.07], [0.21, 0]].reverse(), false));

  // The drum's wall: plaster in sea green, from the floor to the cornice, over the arch as well.
  pile.put(f.lime, curtain(R, -178, MOUTH.from, 0, DRUM.spring, { segs: 34 }));
  pile.put(f.lime, curtain(R, MOUTH.from, MOUTH.to, archY, DRUM.spring, { segs: 30 }));
  pile.put(f.lime, curtain(R, MOUTH.to, 182, 0, DRUM.spring, { segs: 70 }));
  // Walnut where nothing stands before it: under the front, behind the desk, under the window.
  let night = 10;
  const panelled = (a0, a1, many) => { wainscot(wall.on([X((a0 + a1) / 2), 0, 0]), kit, (a1 - a0) * RAD * R, many, night); night += many; };
  panelled(FLIGHT.foot + 5, MOUTH.from - 2.5, 5);
  panelled(-26, -4, 3);
  panelled(52, 104, 6);
  panelled(142, 176, 4);
  // The dado climbs the wall with the stair, and a rail over it.
  const climbs = (lift, section, mat) => {
    const run = [];
    for (let k = 0; k <= 18; k += 1) { const a = FLIGHT.foot + 5 - (k / 18) * (FLIGHT.foot + 5 - FLIGHT.head + 2); run.push({ at: on(R, a, (FLIGHT.foot - a) * CLIMB + lift), side: [0, 1, 0], out: on(-1, a) }); }
    pile.put(mat, swept(run, section, false));
  };
  pile.put(f.dark, curtain(R - 0.015, FLIGHT.head - 2, FLIGHT.foot + 5, 0, (a) => Math.max(0.2, (FLIGHT.foot - a) * CLIMB + 1.05), { segs: 24 }));
  climbs(1.05, [[-0.05, 0], [-0.03, 0.06], [0.02, 0.07], [0.045, 0.045], [0.045, 0]].reverse(), f.walnut);
  climbs(1.1, [[-0.006, 0], [-0.006, 0.05], [0.006, 0.05], [0.006, 0]].reverse(), f.brass);

  // Its panels, framed to the slope the feet go up by, a gilt star let in to each.
  for (let k = 0; k < 8; k += 1) {
    const a = FLIGHT.foot - 3.6 - k * 6.3, q = pile.on(on(R, a), [0, (a + 180) * RAD, 0]), w = 0.25, up = (x, lift) => (FLIGHT.foot - a) * CLIMB + (x / (R * RAD)) * CLIMB + lift;
    const four = (m) => [[-w + m, 0.24 + m], [w - m, 0.24 + m], [w - m, 0.95 - m], [-w + m, 0.95 - m]].map(([x, y]) => new THREE.Vector2(x, up(x, y)));
    const frame = new THREE.Shape(four(0)); frame.holes.push(new THREE.Path(four(0.036).reverse()));
    q.put(f.walnut, new THREE.ExtrudeGeometry(frame, { depth: 0.016, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 1 }), [0, 0, 0.02], [0, 0, 0], 1, '#FFEBDA');
    q.put(f.walnut, new THREE.ExtrudeGeometry(new THREE.Shape(four(0.075)), { depth: 0.004, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.011, bevelSegments: 1 }), [0, 0, 0.018], [0, 0, 0], 1, hash(k * 3) > 0.5 ? '#F0DCCC' : '#FFFFFF');
    q.put(f.brass, rayed(8, 0.042, 0.017, 0.007), [0, up(0, 0.6), 0.034]);
  }
  // Piers of walnut under the gallery and over it, up to the cornice.
  for (const a of PIERS) {
    const p = wall.on([X(a), 0, 0]);
    const proud = CASE + 0.05;
    const heavy = CASES.some((c) => Math.abs(c - a) < 10) ;
    const d = heavy ? proud : 0.09;
    p.put(f.walnut, slab(0.17, 2.36, d, 0.016), [0, 1.42, 0]);
    p.put(f.dark, slab(0.085, 2.0, 0.012, 0.012), [0, 1.42, d]);
    p.put(f.dark, slab(0.21, 0.26, d + 0.025, 0.016), [0, 0.13, 0]);
    p.put(f.brass, slab(0.186, 0.028, d + 0.014, 0.01), [0, 0.32, 0]);
    p.put(f.brass, slab(0.186, 0.028, d + 0.014, 0.01), [0, 2.52, 0]);
    p.put(f.walnut, slab(0.21, 0.24, d + 0.03, 0.02), [0, 2.72, 0]);
    p.put(f.walnut, slab(0.14, 1.72, 0.07, 0.016), [0, LOFT.y + 0.86, 0]);
    p.put(f.brass, slab(0.156, 0.024, 0.085, 0.008), [0, LOFT.y + 1.66, 0]);
  }

  // The cornice: walnut under a brass rail that the dome runs on, lamps hidden behind its lip.
  pile.put(f.walnut, lathe([[R - 0.16, 4.96], [R - 0.2, 4.9], [R - 0.17, 4.85], [R - 0.09, 4.82], [R - 0.07, 4.76], [R, 4.74]], 48));
  pile.put(f.brass, lathe([[R - 0.06, 5.0], [R - 0.2, 4.995], [R - 0.212, 4.97], [R - 0.15, 4.955]], 48));
  // The ship's roundels, all round under it.
  const { frame } = roundel(0.33, 0.03);
  frame.setIndex(Array.from(frame.index.array.slice(0, 72)));   // their edges, lying against the wall, left off
  const fins = light(std('#FFFFFF', { rough: 0.42, metal: 0.5, flat: false, emissive: '#3A2410' }));
  fins.map = fins.bumpMap = fins.emissiveMap = ctx.mats.fins.map;
  fins.bumpScale = 3;
  const amber = ctx.mats.lens.clone();
  for (let k = 0; k < 40; k += 1) {
    const a = k * 9 - 178.5, p = wall.on([X(a), 4.4, 0]);
    p.put(fins, frame, [0, 0, 0.004]);
    p.put(k % 11 === 7 ? f.iron : amber, new THREE.CircleGeometry(0.176, 30), [0, 0, 0.016]);
    if (a > LOFT.from && !kit.plain) p.put(f.brass, lathe([[0.198, 0.03], [0.186, 0.044], [0.172, 0.02]], 26, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  }
  return worlds;
}

///////////////
// The floor
///////////////

function floors({ ctx, pile, porch, f, light }) {
  const wood = f.boards(true);
  const tone = (k) => new THREE.Color().setScalar(0.66 + hash(k * 3.7) * 0.62).multiply(new THREE.Color(1, 0.94 + hash(k) * 0.08, 0.86 + hash(k * 2) * 0.14));
  const rays = (r0, r1, n, seed, segs) => { for (let k = 0; k < n; k += 1) { const g = sector(r0, r1, (k * 360) / n + 0.035, ((k + 1) * 360) / n - 0.035, { segs, y: FLOOR_UP }); const uv = g.attributes.uv, u = hash(k + seed) * 5, v = hash(k * 3 + seed) * 5; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) + u, uv.getY(i) + v); pile.put(wood, g, [0, 0, 0], [0, 0, 0], 1, tone(k + seed)); } };
  const rounds = (r0, r1, n, seed, segs) => { for (let k = 0; k < n; k += 1) { const o = hash(seed) * 40; pile.put(wood, sector(r0, r1, (k * 360) / n + 0.03 + o, ((k + 1) * 360) / n - 0.03 + o, { segs, y: FLOOR_UP, round: true }), [0, 0, 0], [0, 0, 0], 1, tone(k * 7 + seed)); } };
  // A black bed the boards lie on, seen only in the joints between them.
  pile.put(f.iron, new THREE.CircleGeometry(R + 0.02, 64).rotateX(-Math.PI / 2), [0, 0.0005, 0], [0, 0, 0], 1, '#201410');
  rays(0.78, 1.3, 32, 5, 1);
  rays(1.36, 2.42, 60, 71, 1);
  rays(3.32, 4.5, 96, 131, 1);
  for (let i = 0; i < 5; i += 1) rounds(4.56 + i * 0.211, 4.56 + (i + 1) * 0.211 - 0.003, 18, 211 + i * 9, 3);
  const strip = (r0, r1) => pile.put(f.brass, sector(r0, r1, 0, 360, { segs: 48, y: FLOOR_UP + 0.001 }));
  for (const [r0, r1] of [[1.303, 1.357], [2.423, 2.46], [3.283, 3.317], [4.503, 4.557]]) strip(r0, r1);
  // The lapis band and the twelve figures of a sky, each on its own plate.
  const lapis = std('#FFFFFF', { rough: 1, metal: 1, flat: false });
  lapis.map = canvasTex(2048, 696, (pen, w, h) => plates(pen, w, h, false));
  const sheen = canvasTex(1024, 348, (pen, w, h) => plates(pen, w, h, true));
  sheen.colorSpace = THREE.NoColorSpace;
  lapis.roughnessMap = lapis.metalnessMap = sheen;
  light(lapis, { mirror: true });
  for (let k = 0; k < 12; k += 1) {
    const g = sector(2.463, 3.28, k * 30, k * 30 + 30, { segs: 8, y: FLOOR_UP }), uv = g.attributes.uv;
    const u0 = (k % 4) / 4, v1 = 1 - Math.floor(k / 4) / 3;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (i % 9) / 8 / 4, v1 - 1 / 3 + (i < 9 ? 1 : 0) / 3);
    pile.put(lapis, g);
  }
  // The meridian, let in in brass from the pier to the window, its degrees cut across it.
  const line = pile.on([0, FLOOR_UP + 0.0025, 0]);
  line.put(f.brass, sector(0.9, 2.46, 179.3, 180.7));
  line.put(f.brass, sector(3.3, 5.3, 179.72, 180.28));

  // Boards run in from the door to the drum.
  const wide = 0.183;
  for (let i = 0; i < 17; i += 1) {
    const x = PORCH.left + (i + 0.5) * wide, inPassage = Math.abs(x) < LOBBY;
    let d = inPassage ? -0.3 : PORCH.front;
    for (let j = 0; d < 6.4; j += 1) {
      const long = 0.9 + hash(i * 7 + j) * 1.5, to = Math.min(6.4, d + long);
      const g = new THREE.PlaneGeometry(wide - 0.004, to - d - 0.004), uv = g.attributes.uv;
      for (let q = 0; q < 4; q += 1) uv.setXY(q, uv.getX(q) * wide + i * 0.31, uv.getY(q) * (to - d) + j * 0.47);
      if (!(Math.abs(x) > 0.5 && d < FRONT)) porch.put(wood, g.rotateX(-Math.PI / 2), [x, 0.002, -(d + to) / 2], [0, 0, 0], 1, tone(i * 13 + j));
      else if (to > FRONT) { const g2 = new THREE.PlaneGeometry(wide - 0.004, to - FRONT).rotateX(-Math.PI / 2); porch.put(wood, g2, [x, 0.002, -(FRONT + to) / 2], [0, 0, 0], 1, tone(i * 13 + j)); }
      d = to;
    }
  }
  porch.put(f.iron, new THREE.PlaneGeometry(PORCH.right - PORCH.left, 4.4).rotateX(-Math.PI / 2), [(PORCH.left + PORCH.right) / 2, 0.0003, -4.2], [0, 0, 0], 1, '#201410');
  porch.put(f.iron, new THREE.PlaneGeometry(2 * LOBBY, 1.6).rotateX(-Math.PI / 2), [0, 0.0003, -1.25], [0, 0, 0], 1, '#201410');
  porch.put(f.dark, new THREE.PlaneGeometry(ctx.c.w, 0.86).rotateX(-Math.PI / 2), [0, 0.0012, -0.13]);
  return [wood, lapis];
}

///////////////
// The gallery and the stair
///////////////

// Turned brass, bulbs and beads, from its foot at y = 0 to its head at `high`.
const spindle = (high) => lathe([[0.014, 0], [0.009, high * 0.1], [0.0095, high * 0.34], [0.02, high * 0.47], [0.0095, high * 0.6], [0.009, high]], 8, { fine: true });
const RAILING = [[-0.034, -0.012], [-0.04, 0.012], [-0.026, 0.036], [0.026, 0.036], [0.04, 0.012], [0.034, -0.012]].reverse();
const newel = (place, f, high, lit = null) => {
  place.put(f.walnut, lathe([[0.066, 0], [0.066, 0.15], [0.042, 0.21], [0.05, 0.5], [0.044, high - 0.2], [0.066, high - 0.12], [0.07, high]], 8));
  if (lit) for (const y of [0.2, high - 0.1]) place.put(f.brass, lathe([[0.056, y - 0.02], [0.066, y - 0.01], [0.066, y + 0.01], [0.056, y + 0.02]], 20));
  if (!lit) { place.put(f.brass, lathe([[0.071, high], [0.028, high + 0.02], [0.05, high + 0.045], [0.061, high + 0.085], [0.05, high + 0.13], [0, high + 0.16]], 12, { fine: true })); return; }
  // A lantern: a frosted globe in a cage of brass.
  place.put(f.brass, lathe([[0.05, high], [0.03, high + 0.03], [0.022, high + 0.12], [0.06, high + 0.16], [0.075, high + 0.18], [0.07, high + 0.2]], 20));
  place.put(lit, lathe([[0.05, high + 0.19], [0.09, high + 0.24], [0.105, high + 0.3], [0.09, high + 0.37], [0.045, high + 0.42]], 24));
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; place.put(f.brass, bent([0, 0.25, 0.5, 0.75, 1].map((s) => { const r = 0.07 + 0.045 * Math.sin(s * Math.PI); return [Math.sin(a) * r, high + 0.19 + s * 0.24, Math.cos(a) * r]; }), 0.0045, 6, 4)); }
  place.put(f.brass, lathe([[0.075, high + 0.42], [0.07, high + 0.44], [0.03, high + 0.47], [0.02, high + 0.5], [0.028, high + 0.52], [0, high + 0.55]], 20));
};

function gallery({ pile, f, light, glow }) {
  const { from, to, y, r: edge, thick } = LOFT, span = to - from;
  // Its boards run round, its underside is coffered between the piers, blue with a gilt sun in each.
  const tone = (k) => new THREE.Color().setScalar(0.7 + hash(k * 5.1) * 0.5);
  for (let i = 0; i < 6; i += 1) {
    const r0 = edge + 0.02 + i * 0.278, n = 15;
    for (let k = 0; k < n; k += 1) {
      const a0 = from + ((k + (i % 2) * 0.5 - 0.25) * span) / n, a1 = a0 + span / n;
      if (Math.min(a1, to) - Math.max(a0, from) > 0.2) pile.put(f.walnut, sector(r0, Math.min(R, r0 + 0.274), Math.max(a0, from) + 0.03, Math.min(a1, to) - 0.03, { segs: 3, y, round: true }), [0, 0, 0], [0, 0, 0], 1, tone(i * 31 + k));
    }
  }
  pile.put(f.dark, sector(edge + 0.02, R, from, to, { segs: 40, y: y - 0.012, round: true }));
  const sun = light(std('#FFFFFF', { rough: 0.5, flat: false }));
  sun.map = canvasTex(512, 512, coffer);
  const ends = [from, ...PIERS.slice(0), to].filter((a, k, all) => k === 0 || a - all[k - 1] > 2);
  const bays = [];
  for (let k = 0; k + 1 < ends.length; k += 1) { const many = Math.max(1, Math.round((ends[k + 1] - ends[k]) / 18)); for (let j = 0; j < many; j += 1) bays.push([ends[k] + ((ends[k + 1] - ends[k]) * j) / many, ends[k] + ((ends[k + 1] - ends[k]) * (j + 1)) / many]); }
  for (const [a0, a1] of bays) {
    const g = sector(edge + 0.1, R - 0.02, a0, a1, { segs: 4, y: y - thick + 0.05, down: true }), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (i % 5) / 4, i < 5 ? 0 : 1);
    pile.put(sun, g);
  }
  // Beams across under it, and a carved bracket at each pier.
  const curve = new THREE.Shape();
  curve.moveTo(0, 0); curve.lineTo(1.5, 0); curve.lineTo(1.5, -0.1);
  curve.bezierCurveTo(1.3, -0.12, 1.28, -0.02, 1.12, -0.08);
  curve.bezierCurveTo(0.72, -0.2, 0.36, -0.36, 0.17, -0.74);
  curve.bezierCurveTo(0.1, -0.86, 0.12, -0.94, 0, -1.0);
  curve.closePath();
  const bracket = new THREE.ExtrudeGeometry(curve, { depth: 0.07, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.035);
  for (const [a0] of bays.slice(1)) {
    const p = pile.on(on(R - 0.03, a0, y - thick + 0.02), [0, (a0 + 90) * RAD, 0]);
    p.put(f.walnut, slab(1.62, 0.09, 0.13, 0.014, 1, true).translate(0.8, 0, -0.065), [0, -0.0, 0]);
    if (PIERS.includes(a0)) { p.put(f.walnut, bracket, [CASES.some((c) => Math.abs(c - a0) < 10) ? 0.42 : 0.06, -0.04, 0], [0, 0, 0], [CASES.some((c) => Math.abs(c - a0) < 10) ? 0.78 : 1, 0.8, 1]); }
  }
  // Its edge, seen from all over the room: walnut mouldings, a brass bead and a row of studs.
  const how = { from: from * RAD, arc: span * RAD };
  pile.put(f.walnut, lathe([[edge + 0.05, y + 0.002], [edge - 0.045, y + 0.001], [edge - 0.05, y - 0.022], [edge, y - 0.055], [edge, y - 0.19], [edge - 0.03, y - 0.21], [edge - 0.03, y - 0.25], [edge + 0.14, y - 0.262]], 44, how));
  pile.put(f.brass, lathe([[edge - 0.002, y - 0.07], [edge - 0.014, y - 0.082], [edge - 0.002, y - 0.094]], 44, how));
  for (let k = 0; k < 24; k += 1) { const a = from + ((k + 0.5) * span) / 24; pile.put(f.brass, lathe([[0.024, 0], [0, 0.017]], 6), on(edge, a, y - 0.14), aimed(on(-1, a), [0, 1, 0])); }
  // The railing: turned brass between posts, a walnut rail over it.
  const rail = edge + 0.03, high = 0.94;
  const along = (lift) => Array.from({ length: 39 }, (_, k) => { const a = from + (k / 38) * span; return { at: on(rail, a, y + lift), side: on(1, a), out: [0, 1, 0] }; });
  pile.put(f.walnut, swept(along(high), RAILING, true));
  pile.put(f.brass, swept(along(0.075), [[-0.013, -0.006], [-0.013, 0.006], [0.013, 0.006], [0.013, -0.006]].reverse(), true));
  const posts = 6, between = 9, rod = spindle(high - 0.075);
  for (let k = 0; k <= posts; k += 1) {
    const a = from + (k / posts) * span;
    newel(pile.on(on(rail, a + (k === 0 ? 0.6 : k === posts ? -0.6 : 0), y)), f, high + 0.03);
    if (k < posts) for (let j = 1; j < between; j += 1) pile.put(f.brass, rod, on(rail, a + ((j / between) * span) / posts, y + 0.075));
  }
  // Across its far end, where it stops short over the arch.
  const p = pile.on(on(rail, from + 0.6, y), [0, (from + 0.6 - 90) * RAD, 0]);
  p.put(f.walnut, swept([0, 1.68].map((x) => ({ at: [x, high, 0], side: [0, 0, 1], out: [0, 1, 0] })), RAILING, true));
  p.put(f.brass, swept([0, 1.68].map((x) => ({ at: [x, 0.075, 0], side: [0, 0, 1], out: [0, 1, 0] })), [[-0.013, -0.006], [-0.013, 0.006], [0.013, 0.006], [0.013, -0.006]].reverse(), true));
  for (let j = 1; j < 9; j += 1) p.put(f.brass, rod, [j * 0.19, 0.075, 0]);
  pile.put(f.walnut, slab(R - edge, thick + 0.02, 0.05, 0.012, 1, true), on((R + edge) / 2, from, y - thick / 2), [0, (from - 90) * RAD, 0]);
  // Little lamps under it, over each bookcase.
  for (const a of CASES) {
    const q = pile.on(on(4.7, a, y - thick + 0.05));
    q.put(f.brass, lathe([[0.012, -0.02], [0.06, -0.045], [0.088, -0.1], [0.095, -0.13]].reverse(), 12));
    q.put(f.brass, lathe([[0.05, -0.012], [0.05, 0]], 8));
    q.put(glow, lathe([[0, -0.142], [0.04, -0.138], [0.075, -0.115]], 10));
  }
}

function flight(kit) {
  const { pile, soft, f, glow } = kit;
  const n = FLIGHT.treads, rise = LOFT.y / n, step = (FLIGHT.foot - FLIGHT.head) / n, r0 = FLIGHT.r - 0.03, r1 = R;
  for (let k = 0; k < n; k += 1) {
    const a = FLIGHT.foot - k * step, y = (k + 1) * rise, back = a - step - 0.35;
    pile.put(f.walnut, sector(r0, r1, back, a + 0.3, { segs: 1, rows: 1, y }), [0, 0, 0], [0, 0, 0], 1, new THREE.Color().setScalar(0.85 + hash(k * 3) * 0.3));
    // Its nosing, a strip of worn brass let into it, and the riser under, a pierced plate of brass over dark wood.
    const p = pile.on(on((r0 + r1) / 2, a + 0.3, y), [0, (a + 90) * RAD, 0]);
    p.put(f.walnut, slab(r1 - r0, 0.045, 0.02, 0.01, 1, true), [0, -0.0225, -0.012]);
    p.put(f.worn, face2(r1 - r0 - 0.24, 0.05, 1).rotateX(-Math.PI / 2), [0, 0.003, -0.045]);
    p.put(f.dark, face2(r1 - r0, rise - 0.045, 1), [0, -0.045 - (rise - 0.045) / 2, -0.031]);
    for (const u of k % 2 ? [0.5] : [0.17, 0.83]) pile.put(f.brass, spindle(0.865 + (u - 0.3) * rise), on(FLIGHT.r + 0.03, a - step * u, y));   // three to every two treads
  }
  // Mouldings climbing the string it is housed in; under them the chest (observatory-chest.js).
  const line = (lift, r, section, mat, a0 = FLIGHT.foot + 1.2, a1 = FLIGHT.head, segs = 18) => pile.put(mat, swept(Array.from({ length: segs + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / segs; return { at: on(r, a, (FLIGHT.foot - a) * CLIMB + lift), side: [0, 1, 0], out: on(-1, a) }; }), section, false));
  line(0.1, r0, [[-0.09, 0], [-0.08, 0.022], [-0.05, 0.03], [0.0, 0.034], [0.022, 0.02], [0.022, -0.05]].reverse(), f.dark);
  line(-0.02, r0, [[-0.006, 0], [-0.006, 0.03], [0.006, 0.03], [0.006, 0]].reverse(), f.brass);
  pile.put(f.dark, lathe([[r0, 0.2], [r0 - 0.02, 0.19], [r0 - 0.028, 0.17], [r0 - 0.028, 0]], 20, { from: FLIGHT.head * RAD, arc: (FLIGHT.foot - 4.5 - FLIGHT.head) * RAD }));
  // Its head stands on a panelled wall across to the drum's.
  pile.put(f.dark, slab(R - r0, LOFT.y - 0.2, 0.05, 0.01), on((R + r0) / 2, FLIGHT.head, (LOFT.y - 0.2) / 2), [0, (FLIGHT.head - 90) * RAD, 0]);
  // On that wall, seen from the window's seat: the wainscot, damask over it, and an astrolabe on a nail.
  const end = pile.on(on((R + r0) / 2, FLIGHT.head, 0), [0, (FLIGHT.head - 90) * RAD, 0]);
  end.put(f.lime, face2(R - r0, LOFT.y - 0.24), [0, (LOFT.y - 0.24) / 2, 0.052]);
  wainscot(end.on([0, 0, 0.046]), kit, R - r0 - 0.03, 2, 16);
  astrolabe(end.on([0.02, 1.86, 0.054]), kit, 0.4);
  // The handrail, and the newel with its lantern at the foot.
  line(0.97, FLIGHT.r + 0.03, RAILING.map(([s, o]) => [o, s]).reverse(), f.walnut, FLIGHT.foot, FLIGHT.head, 24);
  newel(pile.on(on(FLIGHT.r + 0.03, FLIGHT.foot + 0.6, 0)), f, 1.16, glow);
  soft.put(...on(FLIGHT.r, FLIGHT.foot + 0.6).filter((_, k) => k !== 1), 0.5, 0.5);
}

///////////////
// The dome
///////////////

function roof({ drum, f, light, now, sky, swirl, plain }) {
  const group = new THREE.Group();
  group.name = 'observatory-dome';
  drum.add(group);
  const pile = stack(group);
  const edge = Math.asin(R / DOME.r);
  const at = (az, psi, r = DOME.r) => [r * Math.sin(psi) * Math.sin(az), DOME.y + r * Math.cos(psi), r * Math.sin(psi) * Math.cos(az)];
  // Its skin, painted, left out where the slit is.
  const paint = std('#FFFFFF', { rough: 0.55, metal: 0.1, flat: false });
  paint.map = paint.bumpMap = canvasTex(1536, 1536, (pen, w) => painted(pen, w));
  paint.bumpScale = 0.8;
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec3 q = vInRoom - CROWN; float c = cos(domeTurn), s = sin(domeTurn); q.xz = vec2(c * q.x - s * q.z, s * q.x + c * q.z); if (abs(q.x) < ' + SLIT.half.toFixed(3) + ' && q.z < ' + SLIT.over.toFixed(3) + ' && q.y > ' + (SLIT.low - DOME.y).toFixed(3) + ') discard; }');
  };
  paint.customProgramCacheKey = () => 'observatory-dome';
  light(paint);
  const rows = 7, segs = 48, position = [], normal = [], uv = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let k = 0; k <= segs; k += 1) {
    const psi = edge * (i / rows), a = (k / segs) * TAU, p = at(a, psi);
    position.push(...p);
    normal.push(-Math.sin(psi) * Math.sin(a), -Math.cos(psi), -Math.sin(psi) * Math.cos(a));
    uv.push(0.5 + 0.495 * (i / rows) * Math.sin(a), 0.5 - 0.495 * (i / rows) * Math.cos(a));
    if (i && k) { const b = i * (segs + 1) + k, c = b - segs - 1; index.push(c - 1, b, b - 1, c - 1, c, b); }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  skin.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skin.setIndex(index);
  pile.put(paint, skin);
  // Ribs of brass up to the slit's rails, tied by three rings.
  const station = (az, psi) => ({ at: at(az, psi), side: [Math.cos(az), 0, -Math.sin(az)], out: [-Math.sin(psi) * Math.sin(az), -Math.cos(psi), -Math.sin(psi) * Math.cos(az)] });
  const open = ({ at: p }) => Math.abs(p[0]) < SLIT.half + 0.03 && p[2] < SLIT.over + 0.03;
  const rib = [[-0.055, 0], [-0.026, 0.09], [0.026, 0.09], [0.055, 0]].reverse();
  const studs = [];
  for (let k = 0; k < 16; k += 1) {
    const az = ((k + 0.5) / 16) * TAU, stations = [];
    for (let j = 0; j <= 60; j += 1) {
      const st = station(az, edge * (1 - j / 60));
      if (open(st) || j > 57) break;
      if (j % 9 === 0 || open(station(az, edge * (1 - (j + 1) / 60))) || j === 57) stations.push(st);
      if (j === 12 || j === 27) studs.push(st);
    }
    if (stations.length > 1) pile.put(f.brass, swept(stations, rib, false));
  }
  const flat = [[-0.035, 0], [-0.02, 0.042], [0.02, 0.042], [0.035, 0]];
  for (const [psi, n] of [[0.8, 32], [0.55, 23], [0.31, 15]]) {
    const q = edge * psi, from = Math.asin(Math.min(0.99, (SLIT.half + 0.03) / (DOME.r * Math.sin(q)))), run = [];
    for (let k = 0; k <= n; k += 1) { const az = Math.PI + from + (k / n) * (TAU - 2 * from), st = station(az, q); run.push({ at: st.at, side: [Math.cos(q) * Math.sin(az), -Math.sin(q), Math.cos(q) * Math.cos(az)], out: st.out }); }
    pile.put(f.bronze, swept(run, flat, false));
  }
  for (const st of studs) pile.put(f.brass, lathe([[0.05, 0], [0, 0.034]], 8), st.at.map((v, i) => v + st.out[i] * 0.088), aimed(st.out, [0, 0.3, 1]));
  // The greatest of the painted stars stand out of the paint in gilt, each over its own.
  if (!plain) for (let k = 0; k < 760; k += 1) {
    const s = 1.5 + 5 * hash(k * 8.7) ** 5; if (s < 3.5) continue;
    const st = station(Math.PI - hash(k * 1.9) * TAU, edge * Math.sqrt(hash(k * 4.3)) * 0.94);
    if (!open(st)) pile.put(f.brass, rayed(8, s * 0.021, s * 0.0085, 0.02), st.at.map((v, i) => v + st.out[i] * 0.004), aimed([0, 1, 0].map((v, i) => v - st.out[i] * st.out[1]), st.out));
  }
  // The slit: two deep rails with a rack along them, a head, a foot, and bars across the glass.
  const r2 = Math.sqrt(DOME.r ** 2 - SLIT.half ** 2), over = Math.asin(SLIT.over / r2), foot = Math.acos((SLIT.low - DOME.y) / r2);
  const rail = [[0, -0.16], [0, 0.1], [0.02, 0.12], [0.075, 0.12], [0.095, 0.1], [0.095, 0.05], [0.15, 0.04], [0.15, 0]];
  const up = (a, x, r = r2) => [x, DOME.y + r * Math.cos(a), -r * Math.sin(a)];
  for (const s of [-1, 1]) {
    const stations = Array.from({ length: 21 }, (_, k) => { const a = foot - ((foot + over) * k) / 20; return { at: up(a, s * SLIT.half), side: [s, 0, 0], out: [0, -Math.cos(a), Math.sin(a)] }; });
    pile.put(f.brass, swept(stations, [...rail].reverse(), false));
    for (let k = 0; k < 14; k += 1) { const a = foot - ((foot + over) * (k + 0.5)) / 14; pile.put(f.worn, lathe([[0.018, 0], [0, 0.014]], 6), up(a, s * (SLIT.half + 0.122), r2 - 0.046), aimed([0, -Math.cos(a), Math.sin(a)], [1, 0, 0])); }
  }
  for (const [a, s] of [[foot, 1], [-over, -1]]) {
    const rr = Math.sqrt(DOME.r ** 2 - 0.2);
    pile.put(f.brass, swept([-SLIT.half - 0.1, SLIT.half + 0.1].map((x) => ({ at: up(a, x, rr), side: [0, -s * Math.sin(a), -s * Math.cos(a)], out: [0, -Math.cos(a), Math.sin(a)] })), [...rail].reverse(), false));
  }
  for (let k = -0; k < 5; k += 1) {
    const a = k * SLIT.bars;
    if (a < foot - 0.06) pile.put(f.bronze, bar(up(a, -SLIT.half, DOME.r + 0.02), up(a, SLIT.half, DOME.r + 0.02), 0.022, 8));
  }
  // The sky, and the moon that lights the room, in the shader.
  const night = new THREE.ShaderMaterial({
    uniforms: { ...sky.uniforms, MOON: { value: MOON } },
    vertexShader: sky.vertexShader,
    fragmentShader: 'uniform mat4 toRoom; uniform float now; uniform vec3 MOON; varying vec3 vInRoom;\n' + HEAVEN + '\nvoid main() {\n  vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;\n  vec3 w = normalize(vInRoom - eye);\n  vec3 c = heaven(eye, w, now, ' + (plain ? '1.0' : '2.0') + ') * 1.25 + vec3(0.004, 0.008, 0.026);\n'
      + '  vec3 m = MOON;\n  vec3 ax = normalize(cross(m, vec3(0.3, 0.2, 1.0))); vec3 ay = cross(m, ax);\n  vec2 q = vec2(dot(w, ax), dot(w, ay)) / 0.062; float d = length(q);\n'
      + '  float on = 1.0 - smoothstep(0.97, 1.0, d);\n  float maria = texture2D(swirl, q * 0.16 + 0.31).r * 0.65 + texture2D(swirl, q * 0.5 + 0.1).g * 0.35;\n  float pits = texture2D(swirl, q * 1.3).b;\n'
      + '  vec3 face = mix(vec3(0.5, 0.56, 0.7), vec3(1.2, 1.2, 1.14), smoothstep(0.36, 0.6, maria)) * (0.86 + 0.28 * pits) * (0.8 + 0.2 * sqrt(max(1.0 - d * d, 0.0)));\n'
      + '  if (dot(w, m) > 0.0) { c = mix(c, face * 1.5, on); c += vec3(0.3, 0.42, 0.75) * (0.34 * exp(-max(d - 1.0, 0.0) * 1.1) + 0.12 * exp(-max(d - 1.0, 0.0) * 0.25)) * (1.0 - on); }\n'
      + '  gl_FragColor = vec4(c / (1.0 + max(c - 0.8, 0.0) * 0.6), 1.0);\n  #include <colorspace_fragment>\n}',
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const p = [], ix = [];
  for (let k = 0; k <= 16; k += 1) for (const x of [-1.02, 1.02]) { const a = foot + 0.03 - ((foot + over + 0.06) * k) / 16; p.push(...up(a, x, r2 + 0.13)); if (k && x > 0) { const i = p.length / 3 - 1; ix.push(i - 3, i - 2, i, i - 3, i, i - 1); } }
  const lid = new THREE.BufferGeometry();
  lid.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  lid.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  lid.setIndex(ix);
  lid.computeVertexNormals();
  pile.put(night, lid);
  // The curb it turns on: a brass ring with a rack of teeth all round.
  pile.put(f.bronze, lathe([[R - 0.12, 5.19], [R - 0.13, 5.17], [R - 0.13, 4.97]], 48));
  pile.put(f.brass, lathe([[R - 0.02, 5.24], [R - 0.155, 5.225], [R - 0.155, 5.19], [R - 0.12, 5.185]], 48));
  const tooth = new THREE.BufferGeometry();
  { const s = [], m = [], e = [[-0.045, 0], [-0.028, 0.045], [0.028, 0.045], [0.045, 0]]; for (let k = 0; k < 3; k += 1) { const [x0, z0] = e[k], [x1, z1] = e[k + 1], l = Math.hypot(x1 - x0, z1 - z0); for (const [x, y, z] of [[x0, -0.057, z0], [x1, -0.057, z1], [x1, 0.057, z1], [x0, -0.057, z0], [x1, 0.057, z1], [x0, 0.057, z0]]) { s.push(x, y, z); m.push((z0 - z1) / l, 0, (x1 - x0) / l); } } tooth.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); tooth.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); tooth.setAttribute('uv', new THREE.Float32BufferAttribute(s.filter((_, k) => k % 3 !== 2), 2)); }
  for (let k = 0; k < 88; k += 1) { const a = (k * 360) / 88; pile.put(f.worn, tooth, on(R - 0.125, a, 5.108), [0, (a + 180) * RAD, 0]); }
  pile.done();
  return {
    group,
    move(t, steered) {
      const turn = FACING + 0.03 * Math.sin(t * 0.045) + steered;
      group.rotation.y = turn;
      light.turn.value = turn;
    },
  };
}

///////////////
// The telescope
///////////////

function telescope(kit) {
  const { ctx, room, drum, pile, soft, f, light, now, swirl, scale, glow } = kit;
  const P = [0, SCOPE.y, DRUM.d - SCOPE.d], pierZ = DRUM.d - SCOPE.pier;
  const pole = new THREE.Vector3(0, 0.79, -0.61).normalize();
  // The pier: a step of walnut bound in brass, and a fluted iron column enamelled green.
  const pier = pile.on([0, 0, pierZ]);
  pier.put(f.walnut, lathe([[0.8, 0], [0.8, 0.09], [0.775, 0.115], [0.5, 0.115]], 20, { fine: true }));
  pier.put(f.brass, lathe([[0.802, 0.03], [0.812, 0.038], [0.812, 0.062], [0.802, 0.07]], 20, { fine: true }));
  pier.put(f.enamel, lathe([[0.5, 0.11], [0.5, 0.16], [0.46, 0.205], [0.38, 0.235], [0.35, 0.34]], 20, { fine: true }));
  pier.put(f.enamel, lathe([[0.3, 0.4], [0.292, 0.44], [0.27, 1.1], [0.244, 1.86], [0.244, 1.9]], 80, { flutes: [16, 0.026, 0.43, 1.87] }));
  pier.put(f.enamel, lathe([[0.25, 1.94], [0.275, 2.01], [0.345, 2.07], [0.35, 2.16], [0.24, 2.24], [0.215, 2.34], [0.23, 2.46]], 20, { fine: true }));
  for (const [r, y, h] of [[0.345, 0.37, 0.03], [0.262, 1.92, 0.024], [0.352, 2.13, 0.018]]) pier.put(f.brass, lathe([[r - 0.02, y - h - 0.006], [r + 0.014, y - h * 0.4], [r + 0.014, y + h * 0.4], [r - 0.02, y + h + 0.006]], 20, { fine: true }));
  for (let k = 0; k < 10; k += 1) { const a = ((k + 0.5) / 10) * TAU; pier.put(f.brass, lathe([[0.034, 0], [0.034, 0.005], [0.022, 0.006], [0.022, 0.024], [0.016, 0.03], [0, 0.031]], 12, { fine: true }), [Math.sin(a) * 0.435, 0.212, Math.cos(a) * 0.435]); }
  soft.put(0, pierZ, 2.3, 2.3);

  // The driving clock in its glazed case before the pier: its train, its governor, its weight.
  const c0 = [0, 1.16, pierZ + 0.46];
  const box = pile.on(c0);
  clockCase(drum, c0, now);
  box.put(f.enamel, slab(0.2, 0.3, 0.24, 0.02), [0, -0.52, -0.2]);
  for (const x of [-0.15, 0.15]) box.put(f.brass, slab(0.022, 0.7, 0.008, 0.003), [x, 0.02, -0.1]);
  for (const y of [-0.24, 0.2]) box.put(f.brass, slab(0.32, 0.022, 0.008, 0.003), [0, y, -0.1]);
  // The straps its arbors turn in.
  box.put(f.brass, slab(0.022, 0.44, 0.008, 0.003), [-0.025, -0.02, -0.1]);
  for (const [x, y, long] of [[0.065, 0.03, 0.18], [0.065, 0.108, 0.18], [-0.085, 0.15, 0.14]]) box.put(f.brass, slab(long, 0.018, 0.008, 0.003), [x, y, -0.1]);
  box.put(f.worn, bar([0.1, 0.108, 0.04], [0.1, 0.108, -0.1], 0.007, 6));
  const wheels = [];
  const wheel = (r, teeth, [x, y, z], speed, material = f.brass) => {
    const group = new THREE.Group();
    group.position.set(c0[0] + x, c0[1] + y, c0[2] + z);
    drum.add(group);
    const parts = stack(group);
    parts.put(material, gear(r, teeth, r * 0.09, 0.012, r * 0.14));
    for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; parts.put(material, slab(r * 0.1, r * 0.7, 0.01, 0.004), [-Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42, 0], [0, 0, a]); }
    parts.put(f.worn, lathe([[r * 0.17, 0], [r * 0.17, 0.016], [r * 0.1, 0.022], [0.006, 0.024], [0.006, 0.04], [0, 0.042]], 12), [0, 0, 0], [Math.PI / 2, 0, 0]);
    parts.put(f.worn, bar([0, 0, 0.01], [0, 0, -(z + 0.104)], 0.005, 6));
    parts.done();
    wheels.push([group, speed]);
  };
  wheel(0.15, 24, [-0.03, -0.14, -0.05], 0.1);
  wheel(0.085, 13, [0.095, 0.03, -0.03], -0.175, f.worn);
  wheel(0.055, 9, [-0.02, 0.1, -0.01], 0.28);
  wheel(0.038, 7, [-0.1, 0.15, 0.01], -0.4, f.worn);
  const spin = new THREE.Group();
  spin.position.set(0.1, c0[1] + 0.13, c0[2] + 0.03);
  drum.add(spin);
  const governor = stack(spin);
  governor.put(f.brass, lathe([[0.012, -0.02], [0.006, 0], [0.006, 0.18], [0.013, 0.185], [0, 0.2]], 12));
  for (const s of [-1, 1]) {
    governor.put(f.brass, bar([0, 0.17, 0], [s * 0.075, 0.09, 0], 0.004, 6));
    governor.put(f.brass, bar([0, 0.03, 0], [s * 0.075, 0.09, 0], 0.003, 6));
    governor.put(f.worn, lathe([[0, -0.022], [0.012, -0.018], [0.02, -0.008], [0.022, 0], [0.02, 0.008], [0.012, 0.018], [0, 0.022]], 10), [s * 0.08, 0.088, 0]);
  }
  governor.done();
  box.put(glow, lathe([[0, -0.02], [0.012, -0.012], [0.012, 0.012], [0, 0.02]], 12), [0.17, 0.3, 0.06]);
  box.put(f.worn, bar([-0.17, -0.36, 0.08], [-0.17, -0.62, 0.08], 0.004, 6));
  box.put(f.bronze, lathe([[0, -0.86], [0.05, -0.855], [0.055, -0.84], [0.055, -0.66], [0.045, -0.645], [0.012, -0.63], [0.008, -0.6]], 24), [-0.17, 0, 0.08]);

  // The polar axis in its long bearing on the pier's head.
  const lean = aimed(pole.toArray(), [0, 0.61, 0.79]);
  const axis = pile.on(P, lean);
  axis.put(f.enamel, lathe([[0.12, -1.5], [0.2, -1.5], [0.215, -1.485], [0.215, -1.4], [0.175, -1.35], [0.16, -0.9], [0.175, -0.42], [0.215, -0.37], [0.215, -0.27], [0.19, -0.25], [0.1, -0.25]], 20, { fine: true }));
  for (const [r, y] of [[0.216, -1.44], [0.17, -0.62], [0.216, -0.32]]) axis.put(f.brass, lathe([[r - 0.02, y - 0.03], [r + 0.012, y - 0.015], [r + 0.012, y + 0.015], [r - 0.02, y + 0.03]], 20, { fine: true }));
  for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; axis.put(f.brass, lathe([[0.016, 0], [0.016, 0.014], [0, 0.02]], 6), [Math.sin(a) * 0.226, -1.44, Math.cos(a) * 0.226], aimed([Math.sin(a), 0, Math.cos(a)], [0, 1, 0])); }
  axis.put(f.enamel, slab(0.3, 0.62, 0.3, 0.04).rotateX(Math.PI / 2), [0, -0.86, -0.12]);
  // The rod up from the clock.
  pile.put(f.worn, bar([0.12, c0[1] + 0.4, c0[2] - 0.02], [0.12, 2.02, 0.47], 0.009, 12));
  pile.put(f.brass, lathe([[0.012, 1.62], [0.03, 1.63], [0.03, 1.69], [0.012, 1.7]], 10), [0.12, 0, c0[2] - 0.01]);

  // All that turns about the pole.
  const mount = new THREE.Group();
  mount.position.set(...P);
  mount.rotation.set(...lean);
  drum.add(mount);
  const turning = new THREE.Group();
  turning.name = 'observatory-telescope';
  mount.add(turning);
  const p = stack(turning);
  const hours = scale(Array.from({ length: 24 }, (_, k) => String(k)), 12), degrees = scale(Array.from({ length: 18 }, (_, k) => String(k * 20)), 10);
  // The hour circle: a great toothed wheel, its silvered ring facing down to whoever reads it.
  const low = p.on([0, -1.6, 0], [Math.PI / 2, 0, 0]);
  low.put(f.brass, gear(0.56, 42, 0.024, 0.034, 0.1), [0, 0, -0.017]);
  low.put(hours, dial(0.405, 0.51, 72), [0, 0, 0.0195]);
  low.put(f.brass, lathe([[0.445, -0.018], [0.445, 0.02], [0.4, 0.02], [0.392, 0.012], [0.392, -0.018]].map(([r, y]) => [r - 0.045, y]), 64), [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; low.put(f.brass, slab(0.05, 0.3, 0.028, 0.01), [Math.sin(a) * 0.22, Math.cos(a) * 0.22, -0.012], [0, 0, -a]); }
  low.put(f.brass, lathe([[0.11, -0.03], [0.11, 0.026], [0.09, 0.04], [0.06, 0.05], [0.055, 0.07], [0.03, 0.085], [0, 0.088]], 32), [0, 0, 0], [Math.PI / 2, 0, 0]);
  p.put(f.worn, lathe([[0.09, -1.6], [0.09, -1.48]], 20, { fine: true }));
  // The other axis across it: the tube at one end, the weights that balance it at the other.
  p.put(f.brass, lathe([[0.13, -0.26], [0.17, -0.24], [0.17, -0.19], [0.13, -0.16]], 20, { fine: true }));
  const cross = p.on([0, 0, 0], [0, 0, -Math.PI / 2]);
  cross.put(f.enamel, lathe([[0.12, -0.36], [0.2, -0.36], [0.21, -0.34], [0.21, -0.27], [0.16, -0.22], [0.15, 0.1], [0.165, 0.34], [0.19, 0.38], [0.19, 0.46], [0.12, 0.48]], 20, { fine: true }));
  for (const [r, y] of [[0.211, -0.3], [0.158, 0.05], [0.191, 0.42]]) cross.put(f.brass, lathe([[r - 0.02, y - 0.03], [r + 0.012, y - 0.014], [r + 0.012, y + 0.014], [r - 0.02, y + 0.03]], 20, { fine: true }));
  cross.put(degrees, dial(0.25, 0.33, 48), [0, 0.503, 0], [-Math.PI / 2, 0, 0]);
  cross.put(f.brass, lathe([[0.06, 0.475], [0.34, 0.48], [0.346, 0.505], [0.33, 0.508], [0.33, 0.499], [0.25, 0.499], [0.24, 0.508], [0.06, 0.508]], 40));
  cross.put(f.worn, lathe([[0.055, 0.5], [0.05, 0.53], [0.05, 1.42], [0.062, 1.43], [0.062, 1.47], [0.045, 1.49], [0, 1.5]], 20, { fine: true }));
  for (const [y, r] of [[0.8, 0.205], [0.968, 0.23], [1.148, 0.2], [1.285, 0.15]]) cross.put(f.brass, lathe([[r - 0.03, y - 0.005], [r + 0.004, y - 0.003], [r + 0.004, y + 0.003], [r - 0.03, y + 0.005]], 20, { fine: true }));
  for (const y of [0.88, 1.06, 1.22]) { cross.put(f.worn, bar([0.1, y, 0.12], [0.2, y, 0.24], 0.012, 10)); cross.put(f.brass, lathe([[0, -0.01], [0.022, -0.008], [0.026, 0], [0.022, 0.008], [0, 0.01]], 16, { fine: true }), [0.2, y, 0.24], aimed([0.64, 0, 0.77], [0, 1, 0])); }
  for (const [y, r, h] of [[0.88, 0.225, 0.16], [1.06, 0.225, 0.16], [1.22, 0.165, 0.12]]) cross.put(f.bronze, lathe([[0.05, y - h / 2], [r - 0.018, y - h / 2], [r, y - h / 2 + 0.02], [r, y + h / 2 - 0.02], [r - 0.018, y + h / 2], [0.05, y + h / 2]], 20, { fine: true }));
  for (const y of [0.72]) cross.put(f.brass, lathe([[0.05, y - 0.022], [0.082, y - 0.018], [0.09, y - 0.008], [0.09, y + 0.008], [0.082, y + 0.018], [0.05, y + 0.022]], 20, { fine: true }));

  // The tube, along y from its eyepiece to its great lens; its own +z is its upper side.
  const aim = new THREE.Vector3(0, Math.sin(SCOPE.lift * RAD), -Math.cos(SCOPE.lift * RAD));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...lean)).invert();
  const own = aim.clone().applyQuaternion(q), tip = Math.atan2(own.z, own.y);
  const tube = p.on([SCOPE.off, 0, 0], [tip, 0, 0]);
  // The cradle that carries it: a turned neck off the cross axis, two straps right round the tube, their ears bolted.
  tube.on([0, 0, 0], [0, 0, -Math.PI / 2]).put(f.enamel, lathe([[0.24, 0.1], [0.25, 0.15], [0.235, 0.19], [0.185, 0.225], [0.165, 0.28], [0.18, 0.325], [0.215, 0.34], [0.215, 0.372], [0.1, 0.378]], 36, { fine: true }));
  tube.on([0, 0, 0], [0, 0, -Math.PI / 2]).put(f.brass, lathe([[0.17, 0.262], [0.178, 0.272], [0.178, 0.29], [0.17, 0.3]], 32, { fine: true }));
  for (const y of [-0.27, 0.27]) {
    tube.put(f.brass, lathe([[0.2, y - 0.044], [0.226, y - 0.038], [0.232, y - 0.03], [0.232, y + 0.03], [0.226, y + 0.038], [0.2, y + 0.044]], 36, { fine: true }));
    for (const s of [-1, 1]) { tube.put(f.brass, slab(0.05, 0.07, 0.05, 0.008), [s * 0.024, y, 0.225]); tube.put(f.worn, lathe([[0.016, 0], [0.016, 0.012], [0.009, 0.014], [0.009, 0.022], [0, 0.024]], 6, { fine: true }), [s * 0.049, y, 0.25], [0, 0, (-s * Math.PI) / 2]); }
  }
  const T = SCOPE.nose, B = -SCOPE.tail;
  tube.put(f.brass, lathe([[0.19, -1.72], [0.198, -0.44]], 20, { fine: true }));
  tube.put(f.bronze, lathe([[0.2, -0.44], [0.216, -0.42], [0.216, -0.36], [0.206, -0.34], [0.206, 0.34], [0.216, 0.36], [0.216, 0.42], [0.2, 0.44]], 20, { fine: true }));
  tube.put(f.brass, lathe([[0.199, 0.44], [0.226, T - 0.86], [0.24, T - 0.82], [0.272, T - 0.72], [0.28, T - 0.7], [0.28, T - 0.56], [0.27, T - 0.53], [0.256, T - 0.52], [0.258, T - 0.08], [0.272, T - 0.06], [0.28, T - 0.03], [0.276, T], [0.262, T + 0.004], [0.25, T - 0.02], [0.246, T - 0.5]], 20, { fine: true }));
  tube.put(f.brass, lathe([[0.06, B + 0.44], [0.088, B + 0.46], [0.092, B + 0.5], [0.092, B + 0.62], [0.12, B + 0.66], [0.2, -1.8], [0.212, -1.78], [0.212, -1.72], [0.19, -1.7]], 20, { fine: true }));
  for (const y of [-1.2, -0.72, 1.0, 1.9]) tube.put(f.worn, lathe([[0.19, y - 0.034], [0.221 + y * 0.006, y - 0.016], [0.221 + y * 0.006, y + 0.016], [0.19, y + 0.034]], 20, { fine: true }));
  for (const y of [-1.75, T - 0.63]) for (let k = 0; k < 10; k += 1) { const a = (k / 10) * TAU, r = y > 2 ? 0.279 : y < -1 ? 0.211 : 0.215; tube.put(f.worn, lathe([[0.013, 0], [0.012, 0.005], [0.006, 0.008], [0, 0.008]], 12, { fine: true }), [Math.sin(a) * r, y, Math.cos(a) * r], aimed([Math.sin(a), 0, Math.cos(a)], [0, 1, 0])); }
  // Old High script engraved round the barrel, and the lens itself, blue and violet with its bloom.
  const words = light(std('#FFFFFF', { rough: 0.3, metal: 0.8, flat: false }));
  words.map = canvasTex(1536, 96, script);
  tube.put(words, new THREE.CylinderGeometry(0.2065, 0.2045, 0.19, 32, 1, true), [0, 0.58, 0]);
  const objective = light(std('#10163E', { rough: 0.04, flat: false, emissive: '#1B1A5A', ei: 0.5 }));
  tube.put(objective, lathe([[0.248, T - 0.42], [0.17, T - 0.385], [0.08, T - 0.365], [0, T - 0.36]], 20, { fine: true }));
  const bump = lathe([[0.005, -0.011], [0.005, 0.011]], 4, { from: -Math.PI / 2, arc: Math.PI });
  // Its tail: the focusing tube with its rack and milled heads, and the prism that turns its light up.
  tube.put(f.worn, lathe([[0.058, B + 0.1], [0.058, B + 0.46]], 20, { fine: true }));
  tube.put(f.brass, lathe([[0.058, B + 0.17], [0.072, B + 0.175], [0.072, B + 0.22], [0.058, B + 0.225]], 20, { fine: true }));
  for (const s of [-1, 1]) {
    const knob = tube.on([0, B + 0.55, 0], [0, 0, (-s * Math.PI) / 2]);
    knob.put(f.brass, lathe([[0.014, 0.08], [0.014, 0.15], [0.056, 0.154], [0.058, 0.18], [0.05, 0.188], [0, 0.194]], 14, { fine: true }));
    for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU; knob.put(f.worn, bump, [Math.sin(a) * 0.057, 0.17, Math.cos(a) * 0.057], [0, a, 0]); }
  }
  tube.put(f.enamel, slab(0.16, 0.17, 0.16, 0.024), [0, B + 0.03, -0.08]);
  // Cheeks of turned brass on the prism's house, each held by six screws, the maker's word on its back, a lever to tip it.
  for (const s of [-1, 1]) {
    const cheek = tube.on([s * 0.079, B + 0.03, 0], [0, 0, (-s * Math.PI) / 2]);
    cheek.put(f.brass, lathe([[0.072, 0], [0.074, 0.008], [0.068, 0.014], [0.05, 0.015], [0.046, 0.022], [0.03, 0.026], [0.026, 0.036], [0, 0.038]], 40, { fine: true }));
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; cheek.put(f.worn, lathe([[0.006, 0.012], [0.006, 0.0165], [0, 0.0185]], 10, { fine: true }), [Math.sin(a) * 0.059, 0, Math.cos(a) * 0.059]); }
    if (s > 0) { cheek.put(f.worn, bar([0, 0.036, 0], [0.075, 0.05, 0.02], 0.0055, 9)); cheek.put(f.walnut, lathe([[0, -0.018], [0.011, -0.012], [0.013, 0], [0.011, 0.012], [0, 0.018]], 16, { fine: true }), [0.08, 0.051, 0.021], [0, 0, 1.2]); }
  }
  tube.put(f.brass, slab(0.16, 0.17, 0.001, 0.0005), [0, B + 0.03, -0.08], [0, Math.PI, 0]);
  // The ground glass it throws its picture on, in a deep ring, held by the prism's collar.
  const G = 0.165, z0 = 0.17;
  const eye = tube.on([0, B + 0.03, 0], [Math.PI / 2, 0, 0]);
  eye.put(f.brass, lathe([[0.07, 0.08], [0.07, 0.1], [0.05, 0.11], [0.05, 0.13], [0.1, z0 - 0.02], [G + 0.032, z0], [G + 0.04, z0 + 0.012], [G + 0.04, z0 + 0.05], [G + 0.028, z0 + 0.064], [G, z0 + 0.054], [G, z0 + 0.03]], 32, { fine: true }));
  for (let k = 0; k < 15; k += 1) { const a = (k / 15) * TAU; eye.put(f.worn, bump.clone().scale(1.4, 1.5, 1.2), [Math.sin(a) * (G + 0.039), z0 + 0.031, Math.cos(a) * (G + 0.039)], [0, a, 0]); }
  // Hand wheels on long rods, to move it by from where one stands, and the finder over it.
  for (const s of [-1, 1]) {
    const x = s * 0.2, z = -0.13;
    tube.put(f.worn, bar([x, B + 0.62, z], [x, -0.3, z], 0.009, 12));
    for (const y of [-1.75, -1.2, -0.4]) tube.put(f.brass, lathe([[0.012, y - 0.02], [0.022, y - 0.012], [0.022, y + 0.012], [0.012, y + 0.02]], 18, { fine: true }), [x, 0, z]);
    const h = tube.on([x, B + 0.62, z], [Math.PI / 2, 0, 0]);
    h.put(f.brass, hoop(0.105, 0.0095, 32, 7));
    for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU + s; h.put(f.brass, bar([0, 0, 0], [Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0], 0.0055, 6)); }
    h.put(f.brass, lathe([[0.024, -0.014], [0.026, 0], [0.02, 0.018], [0, 0.022]], 12), [0, 0, 0], [Math.PI / 2, 0, 0]);
    h.put(f.brass, lathe([[0.024, -0.014], [0.026, 0], [0.02, 0.018], [0, 0.022]], 12), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  }
  const finder = (x, z, r, y0, y1) => {
    const g = tube.on([x, 0, z]);
    g.put(f.brass, lathe([[0, y0], [r * 0.42, y0 + 0.004], [r * 0.46, y0 + 0.03], [r * 0.3, y0 + 0.05], [r * 0.3, y0 + 0.12], [r * 0.55, y0 + 0.14], [r * 0.55, y0 + 0.24], [r * 0.8, y0 + 0.28], [r * 0.8, y1 - 0.24], [r, y1 - 0.2], [r, y1], [r * 0.9, y1 + 0.004], [r * 0.86, y1 - 0.1]], 20, { fine: true }));
    g.put(objective, lathe([[r * 0.88, y1 - 0.09], [r * 0.4, y1 - 0.08], [0, y1 - 0.078]], 12));
    return g;
  };
  finder(-0.12, 0.3, 0.052, -2.2, -0.55);
  for (const [x, z, r, y] of [[-0.12, 0.3, 0.052, -1.72], [-0.12, 0.3, 0.052, -0.9]]) {
    tube.put(f.worn, lathe([[r * 0.8, y - 0.016], [r * 1.2, y - 0.012], [r * 1.2, y + 0.012], [r * 0.8, y + 0.016]], 18), [x, 0, z]);
    tube.put(f.worn, bar([x * 0.55, y, 0.16], [x, y, z - r * 0.9], 0.012, 6));
  }
  p.done();

  // What the ground glass shows, brighter as one comes to it.
  const views = lens(kit);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(G, 56), views.material);
  const seat = new THREE.Group();
  seat.position.set(SCOPE.off, 0, 0);
  seat.rotation.set(tip, 0, 0);
  turning.add(seat);
  glass.position.set(0, B + 0.03, z0 + 0.034);
  seat.add(glass);

  const ends = [[SCOPE.off, B + 0.4, 0], [SCOPE.off, T, 0], [0.3, 0, 0], [1.3, 0, 0]].map((v) => new THREE.Vector3(...v));
  ends[0].set(SCOPE.off, Math.cos(tip) * (B + 0.4), Math.sin(tip) * (B + 0.4));
  ends[1].set(SCOPE.off, Math.cos(tip) * T, Math.sin(tip) * T);
  const whole = new THREE.Matrix4(), feet = new THREE.Vector3();
  return {
    move(t, drive) {
      turning.rotation.y = 0.03 * Math.sin(t * 0.045);
      for (const [group, speed] of wheels) group.rotation.z = t * speed * 1.6;
      spin.rotation.y = t * 4.6;
      mount.updateMatrix();
      turning.updateMatrix();
      whole.multiplyMatrices(mount.matrix, turning.matrix);
      ends.forEach((v, k) => light.barrel[k].copy(v).applyMatrix4(whole).add(drum.position));
      light.barrel[4].set(DRUM.x, 0, -SCOPE.pier);
      light.barrel[5].set(DRUM.x, 2.5, -SCOPE.pier);
      let near = 1;
      if (drive.feet) { feet.set(drive.feet.x, drive.feet.y ?? 0, drive.feet.z).applyMatrix4(ctx.toRoom); near = 1 - THREE.MathUtils.smoothstep(Math.hypot(feet.x - DRUM.x - SCOPE.off, feet.z + 5.6), 1.2, 4.5); }
      views.show(now.value, near);
    },
  };
}

// The picture on the ground glass: the sky the slit shows, brought near. Four things in turn: the
// ringed world, the blue one with its moon, the river of lit gas, and a field of stars that a comet crosses.
function lens({ now, swirl }) {
  const material = new THREE.ShaderMaterial({
    uniforms: { swirl, clockNow: now, aim: { value: new THREE.Vector3(0, 0, -1) }, wide: { value: 0.3 }, bright: { value: 1 }, iris: { value: 1 }, crossing: { value: -9 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float clockNow, wide, bright, iris, crossing; uniform vec3 aim; varying vec2 vAt;\n' + HEAVEN + `
      void main() {
        float r = length(vAt);
        vec2 q = vAt * (1.0 + 0.06 * r * r);
        // The air it looks through trembles a little.
        q += 0.004 * vec2(sin(clockNow * 5.1 + q.y * 9.0), cos(clockNow * 4.3 + q.x * 8.0));
        vec3 ax = normalize(cross(aim, vec3(0.0, 1.0, 0.0))), ay = cross(ax, aim);
        vec3 way = normalize(aim + (ax * q.x + ay * q.y) * wide);
        vec3 c = heaven(vec3(4.5, 1.7, -7.7), way, clockNow, 2.0) * 1.7 + vec3(0.006, 0.01, 0.02);
        if (crossing > -2.0 && crossing < 2.0) {
          // Its tail streams from the sun, not from where it has been.
          vec2 d = q - vec2(crossing, 0.24 - crossing * 0.2), tail = vec2(-0.86, 0.51);
          float down = max(dot(d, tail), 0.0), off = dot(d, vec2(tail.y, -tail.x)), gone = max(1.0 - down / 1.15, 0.0) * smoothstep(-0.03, 0.03, dot(d, tail));
          c += vec3(0.5, 0.75, 1.0) * exp(-pow(off / (0.014 + 0.035 * down), 2.0)) * gone * gone * 0.5;
          c += vec3(1.0, 0.92, 0.8) * exp(-pow((off - 0.05 * down * down) / (0.03 + 0.2 * down), 2.0)) * gone * gone * 0.3;
          c += vec3(0.85, 0.95, 1.0) * (1.6 * exp(-dot(d, d) * 3600.0) + 0.5 * exp(-dot(d, d) * 260.0));
        }
        // Hair lines across it, its edge going dark, and the grain of the glass.
        float hair = min(abs(vAt.x), abs(vAt.y)) + (r < 0.12 ? 1.0 : 0.0);
        float px = fwidth(vAt.x);
        c *= 1.0 - 0.7 * (1.0 - smoothstep(0.0, 1.0, hair / (px * 0.9)));
        c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 1.2, abs(r - 0.5) / px));
        c *= smoothstep(iris, iris - 0.08, r) * (1.0 - 0.45 * r * r);
        float grain = fract(sin(dot(floor(vAt * 240.0), vec2(12.9898, 78.233))) * 43758.5453);
        c = c * (0.93 + 0.14 * grain) * bright + vec3(0.02, 0.018, 0.014) * (0.7 + 0.6 * grain);
        gl_FragColor = vec4(c / (1.0 + max(c - 0.8, 0.0) * 0.6), 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const from = new THREE.Vector3(4.5, 1.7, -7.7);
  // The worlds are found afresh where the clock has them (orbits.js).
  const things = [
    [new THREE.Vector3(), 0.38, 'ringed'],
    [new THREE.Vector3(), 0.16, 'blue'],
    [new THREE.Vector3(0.06, 0.52, -0.85).normalize(), 0.5],
    [new THREE.Vector3(0.62, 0.55, -0.56).normalize(), 0.36],
  ];
  const EACH = 15;                                   // seconds: the four make a minute, so midnight falls between two
  return {
    material,
    show(t, near) {
      const k = Math.floor(t / EACH) % things.length, s = (t % EACH) / EACH, u = material.uniforms;
      if (things[k][2]) things[k][0].copy(worldsAt(now.value)[things[k][2]]).sub(from).normalize();
      u.aim.value.copy(things[k][0]);
      u.wide.value = things[k][1] * (1.06 - 0.1 * s);
      u.iris.value = 1.08 * THREE.MathUtils.smoothstep(Math.min(s, 1 - s) * EACH, 0, 0.7);
      u.bright.value = 0.55 + 0.6 * near;
      u.crossing.value = k === 3 ? s * 3.4 - 1.7 : -9;
    },
  };
}

///////////////
// The books
///////////////

function cases(kit) {
  const { pile, wall, soft, f, light, plain } = kit;
  const front = R - CASE + 0.03;
  const books = stock('observatory');
  const back = f.inside(front - 0.16);
  const rolls = light(std('#FFFFFF', { rough: 0.8, flat: false }), { deep: front });
  rolls.map = rolled();
  rolls.vertexColors = true;
  kit.charts = rolls.map;
  const w = 1.585, h = w / 2;
  const flatAt = (a) => pile.on(on(R, a), [0, (a + 180) * RAD, 0]);      // square to the wall at a bearing, for what is made straight
  CASES.forEach((a, n) => {
    const c = wall.on([X(a), 0, 0]);
    // Below, no two alike: fielded doors with their keys, banks of labelled drawers, or plates in their boxes on open shelves.
    const kind = ['drawers', 'plates', 'doors', 'drawers', 'doors'][n], at = { f, own: kit.own };
    if (kind !== 'plates') c.put(f.dark, face2(w, 0.78, 3), [0, 0.39, CASE - 0.02]);
    c.put(f.dark, slab(w, 0.1, CASE + 0.01, 0.012, 3, true), [0, 0.05, 0]);
    if (kind === 'doors') for (const q of [-1, 1]) {
      const p = c.on([(q * w) / 4, 0.44, CASE - 0.02]);
      p.put(f.walnut, slab(w / 2 - 0.03, 0.63, 0.02, 0.006, 2), [0, 0, 0], [0, 0, 0], 1, hash(n + q) > 0.5 ? '#FFF4EA' : '#E6D4C6');
      p.put(f.walnut, moulded(w / 2 - 0.2, 0.43, [[-0.004, 0.018], [0, 0.026], [0.008, 0.038], [0.02, 0.042], [0.032, 0.034], [0.036, 0.019]]), [0, -0.01, 0], [0, 0, 0], 1, '#FFEBDA');
      p.put(f.dark, face2(w / 2 - 0.2, 0.43, 2), [0, -0.01, 0.0205]);
      p.put(f.walnut, slab(w / 2 - 0.25, 0.38, 0.018, 0.018, 2), [0, -0.01, 0.0205], [0, 0, 0], 1, '#F4E4D6');
      p.put(f.brass, rayed(8, 0.05, 0.022, 0.007), [0, -0.01, 0.0385]);
      held(p, at, 0.11, 0.0275, 38 + n + q, [0, 0.264, 0.02]);
      p.put(f.brass, lathe([[0.018, 0], [0.007, 0.012], [0.017, 0.03], [0, 0.043]], 16, { fine: true }), [-q * (w / 4 - 0.055), 0.04, 0.02], [Math.PI / 2, 0, 0]);
      for (const v of [-0.22, 0.22]) p.put(f.brass, bar([q * (w / 4 - 0.018), v - 0.035, 0.022], [q * (w / 4 - 0.018), v + 0.035, 0.022], 0.006, 9));
    } else if (kind === 'drawers') for (let j = 0; j < 2; j += 1) for (let r = 0, y = 0.115; r < 4; r += 1) { const high = [0.2, 0.17, 0.15, 0.13][r]; drawer(flatAt(a - ((j - 0.5) * (w / 2 - 0.01)) / (RAD * R)), at, w / 2 - 0.035, high - 0.012, 0, y + high / 2, CASE - 0.02, n * 9 + r * 2 + j, { cups: 2, charts: false }); y += high; }
    else {
      const deepIn = f.inside(front - 0.1);
      c.put(deepIn, face2(w, 0.7, 3), [0, 0.45, 0.02]);
      for (const y of [0.1, 0.45]) {
        c.put(deepIn, new THREE.PlaneGeometry(w, CASE - 0.03, 2, 1).rotateX(-Math.PI / 2), [0, y + 0.012, CASE / 2]);
        c.put(f.walnut, slab(w, 0.026, 0.03, 0.008, 3, true), [0, y, CASE - 0.035]);
        for (let x = -h + 0.03, j = 0; x < h - 0.09; j += 1) { const t = 0.055 + 0.04 * hash(j * 3 + y * 9); if (hash(j * 5 + y * 7) > 0.08) platebox(c.on([x + t / 2, y + 0.013, CASE - 0.05 - 0.03 * hash(j)], [0, 0, hash(j * 11 + y) > 0.88 ? -0.1 : 0]), at, t, 0.17 + 0.13 * hash(j * 7 + y), 0.24, j * 5 + (y > 0.3 ? 3 : 0), false); x += t + 0.005; }
      }
      for (const x of [-h + 0.02, 0, h - 0.02]) c.put(f.walnut, slab(0.04, 0.72, 0.03, 0.008), [x, 0.45, CASE - 0.03]);
    }
    c.put(f.walnut, board(w, CASE + 0.045, 0.034, 0.012, 3), [0, 0.815, (CASE + 0.045) / 2]);
    c.put(back, face2(w, 1.86, 3), [0, 1.73, 0.015]);
    const tops = [0.815, 1.225, 1.585, 1.94, 2.29], roofs = [1.2, 1.56, 1.916, 2.266, 2.62];
    for (const y of tops.slice(1)) {
      c.put(back, new THREE.PlaneGeometry(w, CASE - 0.05, 2, 1).rotateX(-Math.PI / 2), [0, y, (CASE - 0.05) / 2]);
      if (y > 1.4) c.put(back, new THREE.PlaneGeometry(w, CASE - 0.05, 2, 1).rotateX(Math.PI / 2), [0, y - 0.024, (CASE - 0.05) / 2]);
      c.put(f.walnut, slab(w, 0.03, 0.016, 0.008, 2, true), [0, y - 0.013, CASE - 0.052]);
      if (y < 2.2) for (const q of [-1, 1]) held(c, at, 0.088, 0.022, n * 7 + Math.round(y * 9) + q + 12, [q * 0.4, y - 0.013, CASE - 0.0358]);
    }
    c.put(f.walnut, slab(w, 0.24, CASE - 0.03, 0.02, 3, true), [0, 2.74, 0]);
    c.put(f.brass, slab(w, 0.012, CASE - 0.018, 0.005, 3, true), [0, 2.63, 0]);
    // The books, and in the gaps between them other things.
    tops.forEach((y, k) => {
      const tall = roofs[k] - y;
      const from = X(a) - h + 0.012, put = (at0, long) => books.shelf({ at: [at0, y, CASE - 0.06], long, tall, deep: 0.2, heads: y < 1.4, plain: y > 1.8, gaps: 0.02, piles: 0.05 });
      // Here and there the books stand back for something else.
      const nook = (n * 2 + k * 3) % 5 < 3 ? 0.3 + 0.12 * hash(n * 3 + k) : 0, left = nook ? (w - 0.024 - nook) * (0.12 + 0.76 * hash(n * 7 + k * 5)) : w - 0.024;
      put(from, left);
      if (nook) put(from + left + nook, w - 0.024 - left - nook);
      (nook ? [[left - h + 0.012, left + nook - h + 0.012]] : []).forEach(([x0, x1], i) => {
        const x = (x0 + x1) / 2, z = CASE - 0.17, wide = x1 - x0, p = c.on([x, y, z]), s = n * 5 + k * 3 + i * 7;
        const what = [0, 2, 3, 1, 4, 5, 6][(n * 3 + k * 2) % 7];
        if (what === 0) for (let j = 0, u = -wide / 2 + 0.012; u < wide / 2 - 0.05; j += 1) { const t = 0.045 + 0.025 * hash(j + s); platebox(c.on([x + u + t / 2, y, z + 0.09]), at, t, Math.min(tall - 0.05, 0.17 + 0.07 * hash(j * 3 + s)), 0.16, s + j * 3); u += t + 0.004; }
        else if (what === 1) for (let j = 0; j < Math.min(4, Math.floor(wide / 0.05)); j += 1) eyepiece(c.on([x + (j - (Math.min(4, Math.floor(wide / 0.05)) - 1) / 2) * 0.05, y, z + 0.05 + 0.02 * (j % 2)]), at, 0.017 + 0.007 * hash(j + s), 0.08 + 0.08 * hash(j * 3 + s), j + s);
        else if (what === 2) { p.put(kit.own.plain, stone(Math.min(0.062, wide * 0.4), s), [0, 0.045, 0.02], [s, s * 2, 0], 1, STONES[s % 8]); held(p, at, 0.09, 0.0225, s % 12, [0, 0.014, 0.1]); }
        else if (what === 3 && tall > 0.3) { p.put(f.walnut, lathe([[0.06, 0], [0.062, 0.01], [0.04, 0.018]], 22, { fine: true })); p.put(f.brass, bar([0, 0.01, 0], [0, 0.29, 0], 0.005, 8)); sextant(p.on([0, 0.28, 0.012]), at, Math.min(0.2, wide * 0.8)); }
        else if (what === 4) for (let j = 0; j < 6; j += 1) p.put(rolls, roll(0.024, 0.24, (n + k + j) % 8, 14), [(j < 3 ? j - 1 : j < 5 ? j - 3.5 : 0) * 0.05, 0.024 + (j < 3 ? 0 : j < 5 ? 0.042 : 0.084), 0.11 - 0.03 * hash(j)]);
        else curio(p, f, what);
      });
    });
  });
  books.done(kit.drum, { bent: [0, R], light, deep: front, glow: 0.02, rough: 0.6 });
}

// Small brass things a night watcher keeps: a sphere of rings, an hour glass, a sextant's arc.
function curio(place, f, k) {
  if (k % 2) {
    place.put(f.brass, lathe([[0.045, 0], [0.045, 0.01], [0.016, 0.022], [0.008, 0.05], [0.008, 0.08]], 20));
    for (const [x, y] of [[0, 0.3], [Math.PI / 2 - 0.4, 0], [0.4, 1.4]]) place.put(f.brass, hoop(0.06, 0.0034, 18, 3), [0, 0.142, 0], [x, y, 0]);
    place.put(f.bronze, lathe([[0, -0.018], [0.012, -0.013], [0.018, 0], [0.012, 0.013], [0, 0.018]], 14), [0, 0.142, 0]);
  } else {
    for (const y of [0, 0.17]) place.put(f.walnut, lathe([[0, y], [0.045, y], [0.05, y + 0.006], [0.045, y + 0.014], [0, y + 0.014]], 20));
    for (let j = 0; j < 3; j += 1) { const a = (j / 3) * TAU; place.put(f.brass, bar([Math.sin(a) * 0.038, 0.012, Math.cos(a) * 0.038], [Math.sin(a) * 0.038, 0.172, Math.cos(a) * 0.038], 0.004, 6)); }
    place.put(f.paper, lathe([[0.026, 0.014], [0.03, 0.04], [0.02, 0.07], [0.004, 0.092], [0.02, 0.114], [0.03, 0.144], [0.026, 0.17]], 16), [0, 0, 0], [0, 0, 0], 1, '#C8D8DC');
  }
}

///////////////
// What stands about the floor
///////////////

// The round window under the gallery, deep in a graduated ring of brass, on the ringed planet.
function outlook({ wall, f, now, sky, scale, plain }) {
  const { a, y, r } = WINDOW, p = wall.on([X(a), y, 0]);
  const turn = (180 - a) * RAD, c = Math.cos(turn).toFixed(5), s = Math.sin(turn).toFixed(5);
  const view = new THREE.ShaderMaterial({
    uniforms: sky.uniforms, vertexShader: sky.vertexShader, toneMapped: false,
    fragmentShader: 'uniform mat4 toRoom; uniform float now; varying vec3 vInRoom;\n' + HEAVEN + '\nvec3 brought(vec3 v) { return vec3(' + c + ' * v.x + ' + s + ' * v.z, v.y, ' + c + ' * v.z - ' + s + ' * v.x); }\nvoid main() {\n  vec3 mid = vec3(' + DRUM.x.toFixed(2) + ', 0.0, ' + (-DRUM.d).toFixed(2) + ');\n  vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;\n  vec3 k = heaven(mid + brought(eye - mid), brought(normalize(vInRoom - eye)), now, ' + (plain ? '1.0' : '2.0') + ') * 1.15;\n  gl_FragColor = vec4(k / (1.0 + max(k - 0.8, 0.0) * 0.6), 1.0);\n  #include <colorspace_fragment>\n}',
  });
  p.put(view, dial(0, r + 0.02, 48, 2), [0, 0, 0.09]);
  p.put(f.brass, lathe([[r + 0.29, 0.02], [r + 0.27, 0.12], [r + 0.21, 0.17], [r + 0.19, 0.155], [r + 0.045, 0.155], [r + 0.03, 0.18], [r, 0.16], [r, 0.085]], 64, { fine: true }).rotateX(Math.PI / 2));
  p.put(scale(['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], 30), dial(r + 0.05, r + 0.185, 64), [0, 0, 0.157]);
  for (let k = 0; k < 8; k += 1) { const b = ((k + 0.5) / 8) * TAU; p.put(f.worn, lathe([[0.045, 0.14], [0.04, 0.19], [0, 0.205]], 9), [Math.sin(b) * (r + 0.24), Math.cos(b) * (r + 0.24), 0], [Math.PI / 2, 0, 0]); }
  return view;
}

// The writing desk in the bay on the right, following the wall, and a night's work lying on it.
function desk(kit) {
  const { wall, drum, soft, f, light, glow } = kit;
  const top = 0.77, deep = 0.76, d = wall.on([X(STANDING.desk), 0, 0]);
  d.put(f.walnut, board(2.74, deep, 0.04, 0.014, 5), [0, top, deep / 2]);
  d.put(f.brass, slab(2.7, 0.01, 0.004, 0.002, 5, true), [0, top - 0.02, deep + 0.0005]);
  d.put(f.dark, slab(2.6, 0.08, deep - 0.06, 0.008, 5, true), [0, top - 0.08, 0]);
  d.put(f.hide, board(1.36, 0.5, 0.004, 0.003, 3), [0, top + 0.0045, 0.44], [0, 0, 0], 1, '#2C4A3E');
  // A gallery of pigeonholes along its back.
  d.put(f.walnut, board(2.6, 0.22, 0.02, 0.006, 4), [0, top + 0.29, 0.11]);
  for (let k = 0; k <= 8; k += 1) d.put(f.walnut, slab(0.016, 0.27, 0.2, 0.004), [(k - 4) * 0.32, top + 0.135, 0]);
  d.put(f.dark, slab(2.56, 0.27, 0.006, 0.001, 4), [0, top + 0.135, 0]);
  for (const s of [-1, 1]) {
    // A stack of drawers each side, standing proud, with drop handles and a lock plate.
    const q = d.on([s * 0.98, 0, 0]);
    q.put(f.dark, slab(0.62, 0.66, deep - 0.08, 0.012, 2), [0, 0.4, 0]);
    q.put(f.walnut, slab(0.68, 0.09, deep - 0.03, 0.02, 2, true), [0, 0.045, 0]);
    [0.2, 0.16, 0.12, 0.1].reduce((y, high, k) => {
      const z = deep - 0.08, mid = y + high / 2;
      q.put(f.walnut, slab(0.56, high - 0.014, 0.024, 0.01, 1, true), [0, mid, z], [0, 0, 0], 1, ['#FFF2E6', '#E8D6C8', '#FFFFFF', '#DECABC'][(k + (s > 0 ? 2 : 0)) % 4]);
      for (const x of [-0.045, 0.045]) q.put(f.brass, lathe([[0.012, 0], [0.007, 0.014], [0, 0.02]], 6), [x, mid + 0.012, z + 0.024], [Math.PI / 2, 0, 0]);
      q.put(f.brass, bent([[-0.045, mid + 0.01, z + 0.038], [-0.036, mid - 0.016, z + 0.046], [0.036, mid - 0.016, z + 0.046], [0.045, mid + 0.01, z + 0.038]], 0.004, 5, 3));
      return y + high;
    }, 0.1);
    soft.put(...on(R - 0.42, STANDING.desk - s * 10).filter((_, k) => k !== 1), 1.0, 1.1, STANDING.desk * RAD);
  }
  d.put(f.walnut, slab(1.3, 0.075, 0.022, 0.01, 2, true), [0, top - 0.085, deep - 0.06]);
  // The green lamp, an atlas open under it, loose sheets, brass dividers, a mug gone cold.
  bankers(d.on([-0.52, top, 0.3], [0, 0.3, 0]), f.brass, light(greenGlass()), glow);
  const page = light(std('#FFFFFF', { rough: 0.8, flat: false }));
  page.map = canvasTex(1024, 684, logged);
  const atlas = stock('large');
  atlas.open({ book: 'atlas', pages: page.map, at: [X(STANDING.desk) + 0.06, top + 0.0065, 0.42], turn: 0.05, wide: 0.6, high: 0.4, thick: 0.034 });
  atlas.done(drum, { bent: [0, R], light, glow: 0.03 });
  // Loose leaves, some of them written on.
  const written = (w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, 0.53 + uv.getX(i) * 0.44, 0.03 + uv.getY(i) * 0.94); return g; };
  for (let k = 0; k < 6; k += 1) d.put(k % 2 ? page : f.paper, written(0.17, 0.24).rotateX(-Math.PI / 2), [0.5 + hash(k) * 0.24, top + 0.006 + k * 0.0012, 0.34 + hash(k * 3) * 0.2], [0, hash(k * 7) * 2.4, 0], 1, ['#FFFFFF', '#E8D8B8', '#CFE0E8', '#F4E6CC', '#E0CBA0', '#FFF6E0'][k]);
  for (const x of [0.48, 0.36]) d.put(f.brass, bar([0.42, top + 0.016, 0.6], [x, top + 0.01, 0.46], 0.0036, 5, 0.0012));
  d.put(f.glaze, lathe([[0, 0.002], [0.036, 0.002], [0.041, 0.01], [0.041, 0.09], [0.037, 0.09], [0.036, 0.02], [0, 0.018]], 18, { fine: true }), [0.84, top, 0.5], [0, 0, 0], 1, '#7C6A56');
  d.put(f.glaze, bent([[0.038, 0.072, 0], [0.07, 0.066, 0], [0.068, 0.03, 0], [0.038, 0.024, 0]], 0.0055, 7, 5), [0.84, top, 0.5], [0, 0.7, 0], 1, '#7C6A56');
  // Spectacles of card, one eye red and one blue; a paper bag of sweets.
  const specs = d.on([-0.84, top + 0.003, 0.58], [-Math.PI / 2, 0, 0.5]);
  specs.put(f.paper, slab(0.15, 0.045, 0.002, 0.001));
  specs.put(f.paper, slab(0.052, 0.03, 0.003, 0.001), [-0.036, 0, 0], [0, 0, 0], 1, '#D02018');
  specs.put(f.paper, slab(0.052, 0.03, 0.003, 0.001), [0.036, 0, 0], [0, 0, 0], 1, '#1838C8');
  d.put(f.paper, lathe([[0.034, 0], [0.038, 0.03], [0.031, 0.07], [0.039, 0.1], [0.026, 0.085], [0, 0.08]], 12, { fine: true }), [-0.22, top, 0.24], [0.05, 0.4, 0.04], [1.15, 1, 0.8], '#FFFFFF');
  ['#E83A2A', '#F0B020', '#4AA040', '#E870A0', '#E87020'].forEach((tone, k) => d.put(f.paper, lathe([[0, 0], [0.008, 0.007], [0, 0.022]], 6), [-0.23 + (k < 3 ? (k - 1) * 0.02 : 0.08 + k * 0.012), top + (k < 3 ? 0.08 : 0.006), k < 3 ? 0.24 : 0.27 + k * 0.014], [k < 3 ? 0.4 : 1.4, k, 0], 1, tone));
  deskwork(kit, d, top);
  // Over it a chart of the two skies, framed, and the notes that have grown up round it.
  nest(kit);
  framed(kit, STANDING.desk, 1.92, 1.36, 0.94, 0);
  // To either side of it the moon as she was drawn at the glass, and the great comet.
  framed(kit, STANDING.desk - 16.5, 1.92, 0.62, 0.92, 1);
  framed(kit, STANDING.desk + 16.5, 1.92, 0.62, 0.92, 2);
}

// Four pictures on one sheet, each in a walnut frame with a gilt slip: `which` of them.
let sheet = null;
function framed({ wall, f, light }, a, y, w, h, which) {
  if (!sheet || sheet.light !== light) { sheet = light(std('#FFFFFF', { rough: 0.45, flat: false })); sheet.light = light; sheet.map = canvasTex(1024, 1024, pictures); }
  const face = new THREE.PlaneGeometry(w, h, 4, 1), uv = face.attributes.uv, [u0, v0, u1, v1] = [[0, 0.5, 1, 1], [0, 0, 1 / 3, 0.5], [1 / 3, 0, 2 / 3, 0.5], [2 / 3, 0, 1, 0.5]][which];
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  const p = wall.on([X(a), y, 0]);
  p.put(sheet, face, [0, 0, 0.032]);
  for (const s of [-1, 1]) {
    p.put(f.walnut, slab(w + 0.13, 0.075, 0.055, 0.024, 3, true), [0, (s * (h + 0.06)) / 2, 0]);
    p.put(f.walnut, slab(0.075, h + 0.13, 0.055, 0.024), [(s * (w + 0.06)) / 2, 0, 0]);
    p.put(f.brass, slab(w, 0.012, 0.042, 0.004, 3, true), [0, (s * (h - 0.012)) / 2, 0]);
    p.put(f.brass, slab(0.012, h, 0.042, 0.004), [(s * (w - 0.012)) / 2, 0, 0]);
  }
}

// The desk's chair: turned legs, a saddled seat in green hide, a bowed rail on spindles.
function stool({ pile, soft, f }) {
  const [r, a] = STANDING.seat, c = pile.on(on(r, a), [0, (a + 8) * RAD, 0]);
  soft.put(...on(r, a).filter((_, k) => k !== 1), 0.85, 0.85);
  for (const [x, z] of [[-0.17, 0.16], [0.17, 0.16], [-0.16, -0.17], [0.16, -0.17]]) c.put(f.walnut, lathe([[0.013, 0], [0.018, 0.05], [0.014, 0.09], [0.024, 0.2], [0.017, 0.3], [0.022, 0.34], [0.016, 0.44]], 9), [x * 1.22, 0, z * 1.22], [-z * 0.42, 0, x * 0.42]);
  for (const [p, q] of [[[-0.19, 0.17, 0.18], [-0.18, 0.17, -0.19]], [[0.19, 0.17, 0.18], [0.18, 0.17, -0.19]], [[-0.185, 0.17, 0], [0.185, 0.17, 0]]]) c.put(f.walnut, bar(p, q, 0.011, 7));
  c.put(f.walnut, lathe([[0.19, 0.42], [0.235, 0.435], [0.245, 0.455], [0.235, 0.475], [0.2, 0.478]], 26, { fine: true }), [0, 0, 0], [0, 0, 0], [1, 1, 0.96]);
  c.put(f.hide, lathe([[0.21, 0.474], [0.212, 0.492], [0.19, 0.508], [0.1, 0.512], [0, 0.504]], 22, { fine: true }), [0, 0, 0], [0, 0, 0], [1, 1, 0.96], '#1E5440');
  const bow = Array.from({ length: 9 }, (_, k) => { const b = Math.PI * (0.62 + (k / 8) * 1.76); return [Math.cos(b) * 0.255, 0.74 + 0.02 * Math.cos((k / 8 - 0.5) * 6), Math.sin(b) * 0.25]; });
  c.put(f.walnut, bent(bow, 0.02, 15, 6));
  bow.forEach(([x, y, z], k) => { if (k % 8) c.put(f.walnut, bar([x * 0.84, 0.46, z * 0.84], [x, y, z], 0.0075, 5)); });
}

// A squared rail from a to b, wide across x and thick the other way.
const rail = (place, material, a, b, wide, thick, tint = null) => {
  const way = b.map((v, k) => v - a[k]), long = Math.hypot(...way);
  place.on(a.map((v, k) => (v + b[k]) / 2), aimed(way, [0, way[2] > 0 ? 1 : -1, way[2] === 0 ? 1 : 0])).put(material, slab(wide, long, thick, 0.008).translate(0, 0, -thick / 2), [0, 0, 0], [0, 0, 0], 1, tint);
};
// The observer's chair: a long back leaning like a ladder, a buttoned seat hooked on its rungs at
// whatever height the eyepiece has come to, and a prop behind; on brass castors.
function watcher({ pile, soft, f }) {
  const [x, d] = STANDING.chair, c = pile.on([x - DRUM.x, 0, DRUM.d - d], [0, 0.95, 0]);
  soft.put(x - DRUM.x, DRUM.d - d, 1.1, 1.2);
  const up = (y) => 0.27 - (y - 0.06) * 0.34;         // the back's line: how far forward it is at a height
  for (const s of [-0.24, 0.24]) {
    for (const [a, b, w, t] of [[[s, 0.06, up(0.06)], [s, 1.5, up(1.5)], 0.034, 0.062], [[s, 0.06, -0.36], [s, 1.16, up(1.16) - 0.03], 0.03, 0.045], [[s, 0.13, up(0.13)], [s, 0.13, -0.33], 0.026, 0.04], [[s * 0.92, 0.6, 0.3], [s * 0.92, 0.36, up(0.36)], 0.026, 0.036]]) for (const flip of [0, 1]) rail(c, f.walnut, flip ? b : a, flip ? a : b, w, t);
    for (const z of [up(0.06), -0.36]) c.put(f.brass, lathe([[0, 0], [0.024, 0.004], [0.03, 0.026], [0.02, 0.05], [0.012, 0.08]], 12), [s, 0, z]);
    c.put(f.brass, lathe([[0.024, -0.03], [0.024, 0.03]], 12), [s, 1.5, up(1.5)], [0, 0, Math.PI / 2]);
  }
  for (let k = 0; k < 8; k += 1) { const y = 0.24 + k * 0.165; c.put(f.brass, bar([-0.24, y, up(y)], [0.24, y, up(y)], 0.011, 8)); }
  const pad = (w, h, at, turn, buttons) => {
    const q = c.on(at, turn);
    cushion(q, f.hide, w, h, 0.085, '#7A3A22', buttons, '#4A2012', [18, 14]);
    q.put(f.walnut, slab(w + 0.03, h + 0.03, 0.03, 0.01), [0, 0, -0.026]);
    for (const [bx, by] of buttons) q.put(f.brass, lathe([[0.011, 0.044], [0.008, 0.052], [0, 0.055]], 12, { fine: true }), [bx, by, 0], [Math.PI / 2, 0, 0]);
  };
  pad(0.45, 0.38, [0, 0.62, up(0.62) + 0.24], [-Math.PI / 2 - 0.05, 0, 0], [-0.13, 0, 0.13].flatMap((bx) => [[bx, 0.08], [bx, -0.08]]));
  pad(0.43, 0.3, [0, 1.13, up(1.13) + 0.045], [-0.33, 0, 0], [-0.13, 0, 0.13].flatMap((bx) => [[bx, 0.055], [bx, -0.055]]));
}

// The spheres: a great armillary on its stand, its rings turning one within another about a small
// blue world. Returns what turns them.
function spheres({ drum, pile, soft, f, scale }) {
  const [x, d] = STANDING.spheres, at = [x - DRUM.x, 0, DRUM.d - d], mid = 1.24, r = 0.52;
  soft.put(at[0], at[2], 1.6, 1.6);
  const s = pile.on(at);
  s.put(f.walnut, lathe([[0.06, 0.2], [0.09, 0.24], [0.05, 0.3], [0.04, 0.36], [0.075, 0.44], [0.055, 0.54], [0.035, 0.6], [0.06, 0.64], [0.03, 0.68]], 20));
  s.put(f.brass, lathe([[0.03, 0.66], [0.05, 0.675], [0.03, 0.69], [0.022, mid - r - 0.05]], 14));
  for (let k = 0; k < 4; k += 1) {
    const a = ((k + 0.5) / 4) * TAU, out = (q, y) => [Math.sin(a) * q, y, Math.cos(a) * q];
    s.put(f.walnut, bent([out(0.05, 0.27), out(0.16, 0.3), out(0.25, 0.16), out(0.34, 0.035), out(0.4, 0.04)], 0.022, 7, 6));
    s.put(f.brass, bent([out(0.03, 0.66), out(0.26, 0.74), out(0.46, 0.98), out(r + 0.035, mid - 0.02)], 0.011, 7, 5));
  }
  const band = (R0, wide, thick) => lathe([[R0, -wide / 2], [R0 + thick, -wide / 2], [R0 + thick, wide / 2], [R0, wide / 2], [R0, -wide / 2]], 30, { fine: true });
  s.put(f.walnut, lathe([[r + 0.012, mid - 0.018], [r + 0.075, mid - 0.018], [r + 0.08, mid], [r + 0.012, mid], [r + 0.012, mid - 0.018]], 36, { fine: true }));
  s.put(scale(['ARIES', 'TAVRVS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO', 'LIBRA', 'SCORPIO', 'SAGITTA', 'CAPER', 'AQVA', 'PISCES'], 30), dial(r + 0.014, r + 0.074, 36), [0, mid + 0.0012, 0], [-Math.PI / 2, 0, 0]);
  const group = (parent, y, turn) => { const g = new THREE.Group(); g.position.set(...y); g.rotation.set(...turn); parent.add(g); return g; };
  const lean = group(drum, [at[0], mid, at[2]], [0, 0.5, 0.41]);
  const outer = stack(lean);
  outer.put(f.brass, band(r - 0.016, 0.03, 0.012), [0, 0, 0], [Math.PI / 2, 0, 0]);
  outer.put(f.worn, bar([0, -r, 0], [0, r, 0], 0.007, 8));
  outer.done();
  const spin = group(lean, [0, 0, 0], [0, 0, 0]), inner = stack(spin);
  inner.put(f.brass, band(r - 0.05, 0.034, 0.008));
  for (const v of [-1, 1]) inner.put(f.worn, band((r - 0.05) * Math.cos(23.4 * RAD), 0.014, 0.007), [0, v * (r - 0.05) * Math.sin(23.4 * RAD), 0]);
  inner.put(f.brass, band(r - 0.075, 0.075, 0.006), [0, 0, 0], [23.4 * RAD, 0, 0]);
  inner.done();
  const world = group(lean, [0, 0, 0], [0, 0, 0]), ball = stack(world);
  ball.put(f.glaze, lathe([[0, -0.1], [0.05, -0.087], [0.087, -0.05], [0.1, 0], [0.087, 0.05], [0.05, 0.087], [0, 0.1]], 22, { fine: true }), [0, 0, 0], [0, 0, 0], 1, '#2A5C9A');
  ball.done();
  return (t) => { spin.rotation.y = t * 0.09; world.rotation.y = -t * 0.5; };
}

// Along the left wall and the front: a tall regulator, its pendulum swinging, pictures, and glass
// plates of far things on a lit pane. Returns what keeps the time.
function instruments(kit) {
  const { wall, drum, f, light, soft } = kit;
  const a = -84, c = wall.on([X(a), 0, 0]);
  regulator(kit, a);
  const hung = (y, z) => { const g = new THREE.Group(); g.position.set(...on(R - z, a, y)); g.rotation.y = (a + 180) * RAD; drum.add(g); return g; };
  const hand = (long, wide, z) => { const g = hung(1.68, z), h = stack(g); h.put(f.iron, slab(wide, long, 0.003, 0.001), [0, long / 2 - 0.02, 0]); h.done(); return g; };
  const short = hand(0.105, 0.012, 0.222), long = hand(0.16, 0.007, 0.226);
  const swing = hung(1.42, 0.14), q = stack(swing);
  q.put(f.worn, bar([0, 0.14, 0], [0, -0.6, 0], 0.005, 6));
  c.put(f.worn, bar([0, 1.555, 0.02], [0, 1.555, 0.215], 0.007, 6));         // the cock it hangs from, behind the dial
  q.put(f.brass, lathe([[0, -0.022], [0.06, -0.018], [0.088, 0], [0.06, 0.018], [0, 0.022]], 24, { fine: true }), [0, -0.64, 0], [Math.PI / 2, 0, 0]);
  q.done();
  [[-131, 3.05, 0.6, 0.9, 3], [-142, 3.7, 0.5, 0.74, 1]].forEach(([b, y, w, h, k]) => framed(kit, b, y, w, h, k));
  quadrant(kit);
  coathooks(kit, -111.5);
  astrolabe(wall.on([X(-119.5), 3.62, 0]), kit, 0.5);
  chartrack(kit);
  suns(drum, on(R - 0.052, -99, 1.06), (-99 + 180) * RAD, kit.now);
  // The plates, stood before their lamp.
  platerack(kit, canvasTex(1152, 768, (pen, w) => { pen.save(); pen.scale(w / 576, w / 576); exposed(pen, 576, 384); pen.restore(); }));
  return (t) => {
    swing.rotation.z = 0.075 * Math.sin(t * Math.PI);
    short.rotation.z = -t * 0.0006 - 1.2;
    long.rotation.z = -Math.floor(t) * (TAU / 60);
  };
}

// A quarter of a ring facing +z, from straight down round to straight right, its texture run along it
// with its top to the middle.
const quarter = (r0, r1, segs) => {
  const g = new THREE.PlaneGeometry(1, 1, segs, 1), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 1) { const a = (1 - uv.getX(i)) * (Math.PI / 2), r = r1 + (r0 - r1) * uv.getY(i); p.setXYZ(i, Math.cos(a) * r, -Math.sin(a) * r, 0); }
  return g;
};
// The mural quadrant, for taking a star's height as it crosses the meridian: a quarter circle of brass
// against the wall over the clock, its limb divided to the half degree, a sighting bar on its pin.
function quadrant({ wall, f, scale }) {
  const q = wall.on([X(-88), 3.96, 0]), r = 1.4;
  const band = (r0, r1, z, mat, segs) => {
    q.put(mat, quarter(r0, r1, segs), [0, 0, z]);
    for (const [at, s] of [[r1, 1], [r0, -1]]) {
      const g = new THREE.PlaneGeometry(1, 1, segs, 1), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i += 1) { const a = (s > 0 ? uv.getX(i) : 1 - uv.getX(i)) * (Math.PI / 2); p.setXYZ(i, Math.cos(a) * at, -Math.sin(a) * at, (1 - uv.getY(i)) * z); n.setXYZ(i, s * Math.cos(a), -s * Math.sin(a), 0); }
      q.put(mat, g);
    }
  };
  band(r - 0.24, r, 0.045, f.brass, 26);
  band(0.62, 0.68, 0.035, f.worn, 14);
  q.put(scale(['0', '10', '20', '30', '40', '50', '60', '70', '80'], 10, 1024), quarter(r - 0.19, r - 0.05, 26), [0, 0, 0.047]);
  q.put(f.brass, slab(r, 0.08, 0.05, 0.012, 4, true), [r / 2, -0.03, 0]);
  q.put(f.brass, slab(0.08, r, 0.05, 0.012), [0.03, -r / 2, 0]);
  for (const a of [30, 60]) q.put(f.worn, slab(r - 0.24, 0.045, 0.03, 0.008, 3, true), [Math.cos(a * RAD) * 0.58, -Math.sin(a * RAD) * 0.58, 0], [0, 0, -a * RAD]);
  // The bar, its two sights, and the pin.
  const bar2 = q.on([0, 0, 0.055], [0, 0, -41 * RAD]);
  bar2.put(f.iron, slab(r + 0.16, 0.05, 0.016, 0.006, 4, true), [(r + 0.16) / 2 - 0.08, 0, 0]);
  for (const x of [0.16, r - 0.02]) bar2.put(f.brass, slab(0.022, 0.1, 0.07, 0.006), [x, 0, 0.012]);
  q.put(f.brass, lathe([[0.075, 0.045], [0.07, 0.08], [0.03, 0.09], [0.026, 0.115], [0, 0.125]], 20), [0, 0, 0], [Math.PI / 2, 0, 0]);
}

// Rolled charts lying in a rack on the wall, by the stair's foot.
function chartrack({ wall, f, light, charts }) {
  const paper = light(std('#FFFFFF', { rough: 0.8, flat: false }));
  paper.map = charts;
  paper.vertexColors = true;
  const c = wall.on([X(-112.5), 2.72, 0]), w = 0.92, h = 0.62, deep = 0.24;
  c.put(f.dark, face2(w, h, 2), [0, 0, 0.012]);
  for (const s of [-1, 1]) c.put(f.walnut, slab(0.035, h + 0.1, deep, 0.01), [(s * w) / 2, 0, 0]);
  for (const y of [-h / 2, 0, h / 2]) c.put(f.walnut, slab(w, 0.03, deep - 0.01, 0.008, 2, true), [0, y, 0]);
  c.put(f.brass, slab(w - 0.05, 0.012, deep - 0.004, 0.004, 2, true), [0, h / 2 + 0.004, 0]);
  [[-0.36, 0, 0.048], [-0.262, 0, 0.044], [-0.312, 1, 0.042], [-0.09, 0, 0.05], [0.2, 0, 0.046], [0.296, 0, 0.044], [0.39, 0, 0.042], [0.25, 1, 0.044]].forEach(([x, up, r], k) => c.put(paper, roll(r, 0.24, k % 8, 11), [x, -h / 2 + 0.016 + r + up * 0.078, deep + 0.02 + hash(k) * 0.05], [0, (hash(k * 3) - 0.5) * 0.1, 0], 1, ['#FFFFFF', '#E8DCC4', '#F4E8D0'][k % 3]));
  [[-0.38, 0, 0.044], [-0.1, 0, 0.046], [-0.004, 0, 0.044], [-0.05, 1, 0.043], [0.36, 0, 0.05]].forEach(([x, up, r], k) => c.put(paper, roll(r, 0.24, (k * 3 + 1) % 8, 11), [x, 0.016 + r + up * 0.078, deep + 0.02 + hash(k * 5) * 0.05], [0, (hash(k * 7) - 0.5) * 0.1, 0], 1, ['#F0E4CC', '#FFFFFF', '#E0D2B4'][k % 3]));
}

///////////////
// The gallery's things
///////////////

// Up there: an orrery under its dome (observatory-suns.js), a globe of the stars at the far end, and by the
// stair's head the wheel that turns the dome, which turns it for whoever stands at it.
function upstairs(kit) {
  const { ctx, drum, pile, wall, f, light } = kit;
  const y = LOFT.y;
  lofted(kit, y, [[6, 1.5], [24, 1.56], [42, 1.56], [114, 1.56], [132, 1.56], [152, 1.62]]);
  orrery(drum, on(5.24, STANDING.orrery, y), (STANDING.orrery + 180) * RAD, kit.now);
  // The globe of the stars in its cradle.
  const [gx, , gz] = on(4.9, STANDING.globe), s = pile.on([gx, y, gz]);
  for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU + 0.4; s.put(f.walnut, bent([[Math.sin(a) * 0.34, 0.01, Math.cos(a) * 0.34], [Math.sin(a) * 0.2, 0.2, Math.cos(a) * 0.2], [Math.sin(a) * 0.12, 0.42, Math.cos(a) * 0.12], [Math.sin(a) * 0.37, 0.8, Math.cos(a) * 0.37]], 0.022, 7, 6)); }
  s.put(f.walnut, lathe([[0.335, 0.8], [0.4, 0.8], [0.41, 0.82], [0.4, 0.835], [0.335, 0.835]], 36));
  s.put(f.brass, hoop(0.334, 0.008, 28, 3), [0, 0.835, 0], [0, 0.5, 0]);
  const orb = light(std('#FFFFFF', { rough: 0.22, flat: false }));
  orb.map = canvasTex(768, 384, starry);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.318, 24, 12), orb);
  globe.position.set(gx, y + 0.835, gz);
  globe.rotation.set(0.2, 1, 0.36);
  drum.add(globe);
  // The dome's wheel, on its bracket on the wall, with an endless rope up to the curb.
  const w = wall.on([X(STANDING.wheel), y, 0]);
  w.put(f.iron, slab(0.2, 0.42, 0.045, 0.016), [0, 1.0, 0]);
  w.put(f.brass, lathe([[0.06, 0.045], [0.032, 0.07], [0.032, 0.2]], 16), [0, 1.02, 0], [Math.PI / 2, 0, 0]);
  for (const x of [-0.1, 0.1]) w.put(f.paper, bar([x, 1.02, 0.12], [x, 1.98, 0.12], 0.011, 6), [0, 0, 0], [0, 0, 0], 1, '#C8A070');
  const wheel = new THREE.Group();
  wheel.position.set(...on(R - 0.21, STANDING.wheel, y + 1.02));
  wheel.rotation.set(0, (STANDING.wheel + 180) * RAD, 0);
  drum.add(wheel);
  const turning = new THREE.Group();
  wheel.add(turning);
  const v = stack(turning);
  v.put(f.brass, hoop(0.25, 0.014, 26, 5));
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; v.put(f.brass, bar([0, 0, 0], [Math.sin(a) * 0.245, Math.cos(a) * 0.245, 0], 0.009, 6)); v.put(f.walnut, lathe([[0.01, 0.25], [0.017, 0.29], [0.014, 0.34], [0, 0.35]], 8), [0, 0, 0], [0, 0, -a]); }
  v.put(f.brass, lathe([[0.045, -0.02], [0.05, 0.01], [0.03, 0.035], [0, 0.04]], 16), [0, 0, 0], [Math.PI / 2, 0, 0]);
  v.done();
  const feet = new THREE.Vector3(), [hx, , hz] = on(4.7, STANDING.wheel);
  let turned = 0, last = null;
  return {
    // How far the wheel has turned the dome: slowly to and fro while one stands at it, and back again after.
    steer(t, drive) {
      globe.rotation.y = 1 + t * 0.02;
      const step = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      let at = false;
      if (drive.feet) { feet.set(drive.feet.x, drive.feet.y ?? 0, drive.feet.z).applyMatrix4(ctx.toRoom); at = feet.y > 2.5 && Math.hypot(feet.x - DRUM.x - hx, feet.z + DRUM.d - hz) < 0.85; }
      const goal = at ? 0.18 * Math.sin(t * 0.32) : 0;
      const move = Math.max(-0.09 * step, Math.min(0.09 * step, goal - turned));
      turned += move;
      turning.rotation.z = turned * 24;
      return turned;
    },
  };
}

///////////////
// Dust in the moonlight
///////////////

function dust({ room, light, now }) {
  const many = 1500, way = new THREE.Vector3(), position = new Float32Array(many * 3), seed = new Float32Array(many);
  for (let k = 0; k < many; k += 1) {
    const psi = 0.05 + hash(k * 1.7) * 1.0, x = (hash(k * 2.9) - 0.5) * 1.8, r = Math.sqrt(DOME.r ** 2 - x * x);
    const top = [DRUM.x + x, DOME.y + r * Math.cos(psi), -DRUM.d - r * Math.sin(psi)], s = hash(k * 5.3) * (top[1] / moonAt(k * 360 / many).y);   // some wherever its light will come in on its way round
    way.copy(MOON);
    position[k * 3] = top[0] - way.x * s; position[k * 3 + 1] = top[1] - way.y * s; position[k * 3 + 2] = top[2] - way.z * s;
    seed[k] = hash(k * 7.7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { clockNow: now, domeTurn: light.turn, toRoom: light.shared.toRoom, MOON: { value: MOON } },
    vertexShader: DRAWN + `uniform float clockNow; uniform mat4 toRoom; attribute float seed; varying float vOn;
      void main() {
        vec3 p = position + 0.16 * vec3(sin(clockNow * 0.13 + seed * 40.0), sin(clockNow * 0.09 + seed * 70.0), cos(clockNow * 0.11 + seed * 55.0));
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        vOn = slitAt(p, MOON, 0.05) * (0.45 + 0.55 * sin(clockNow * (0.5 + seed) + seed * 90.0)) * smoothstep(0.3, 1.0, -v.z) * smoothstep(9.0, 3.0, -v.z);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp((4.0 + 5.0 * seed) / max(-v.z, 0.3), 1.0, 4.0);
      }`,
    fragmentShader: 'varying float vOn; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.66, 0.78, 1.0) * vOn * (1.0 - smoothstep(0.2, 1.0, d)) * 0.5, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  room.add(points);
  return () => {};
}

///////////////
// Drawing
///////////////

// A silvered scale unrolled: `words` each in its own part of it, `marks` lines to a part, on the outer edge.
function graduated(pen, w, h, words, marks) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#CFC8B2'); g.addColorStop(0.5, '#EAE4D0'); g.addColorStop(1, '#C4BCA4');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? 'rgba(90,70,40,0.12)' : 'rgba(255,255,255,0.16)'; pen.fillRect(hash(k * 3.1) * w, hash(k * 5.3) * h, 10 + hash(k) * 60, 0.8); }
  pen.fillStyle = '#16100C';
  const n = words.length;
  for (let k = 0; k < n * marks; k += 1) { const x = (k / (n * marks)) * w, whole = k % marks === 0, half = marks % 2 === 0 && k % (marks / 2) === 0; pen.fillRect(x - (whole ? 1.4 : 0.7), 3, whole ? 2.8 : 1.4, whole ? 30 : half ? 22 : 13); }
  pen.fillRect(0, 2, w, 1.6); pen.fillRect(0, h - 3, w, 1.6);
  pen.font = '700 25px ' + SERIF; pen.textAlign = 'center'; pen.textBaseline = 'middle';
  words.forEach((word, k) => { for (const x of k ? [(k / n) * w] : [0, w]) pen.fillText(word, x, 46); });
}

// The ship's own writing on a band of brass: circles within circles, arcs and dots, joined along a line.
function script(pen, w, h) {
  pen.fillStyle = '#C89A4C'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 300; k += 1) { pen.fillStyle = k % 2 ? 'rgba(80,46,14,0.14)' : 'rgba(255,240,200,0.16)'; pen.fillRect(hash(k * 3.1) * w, hash(k * 5.3) * h, 10 + hash(k) * 50, 1); }
  pen.strokeStyle = pen.fillStyle = '#2A1608';
  for (const y of [5, 10, h - 10, h - 5]) pen.fillRect(0, y, w, y === 5 || y === h - 5 ? 2.4 : 1.2);
  for (let k = 0; k < 16; k += 1) {
    const x = ((k + 0.5) / 16) * w, y = h / 2, r = 29;
    const ring = (a, b, q, wide) => { pen.lineWidth = wide; pen.beginPath(); pen.arc(a, b, q, 0, TAU); pen.stroke(); };
    ring(x, y, r, 2.6); ring(x, y, r - 5, 1);
    for (let j = 0; j < 2 + (k % 3); j += 1) { const a = hash(k * 5 + j) * TAU, q = 6 + hash(k + j * 7) * 8; ring(x + Math.cos(a) * (r - q - 3), y + Math.sin(a) * (r - q - 3), q, 1.8); if (j % 2) { pen.beginPath(); pen.arc(x + Math.cos(a) * (r - q - 3), y + Math.sin(a) * (r - q - 3), 2.6, 0, TAU); pen.fill(); } }
    for (let j = 0; j < 3; j += 1) { const a = hash(k * 9 + j * 3) * TAU; pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); pen.lineTo(x + Math.cos(a + 2) * r, y + Math.sin(a + 2) * r); pen.stroke(); }
    pen.fillRect(x + r, y - 1, w / 16 - 2 * r, 2);
  }
}

// One coffer of the gallery's underside: night blue, a gilt sun with a face of rays, a border.
function coffer(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, '#26407C'); g.addColorStop(1, '#101B40');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k += 1) { pen.fillStyle = k % 2 ? 'rgba(4,8,24,0.25)' : 'rgba(110,140,200,0.1)'; pen.beginPath(); pen.arc(hash(k * 3) * w, hash(k * 5) * h, 3 + hash(k) * 16, 0, TAU); pen.fill(); }
  pen.fillStyle = pen.strokeStyle = '#D9A348';
  pen.lineWidth = 7; pen.strokeRect(26, 26, w - 52, h - 52);
  pen.lineWidth = 2; pen.strokeRect(40, 40, w - 80, h - 80);
  pen.save(); pen.translate(w / 2, h / 2);
  for (let k = 0; k < 24; k += 1) { pen.save(); pen.rotate((k / 24) * TAU); pen.beginPath(); pen.moveTo(-8, -66); pen.quadraticCurveTo(k % 2 ? 12 : 0, -100, 0, k % 2 ? -128 : -158); pen.quadraticCurveTo(k % 2 ? 2 : 0, -100, 8, -66); pen.fill(); pen.restore(); }
  pen.lineWidth = 6; pen.beginPath(); pen.arc(0, 0, 54, 0, TAU); pen.stroke();
  pen.beginPath(); pen.arc(0, 0, 40, 0, TAU); pen.fill();
  pen.restore();
  for (let k = 0; k < 46; k += 1) { const a = hash(k * 1.9) * TAU, r = 172 + hash(k * 4.3) * 90; const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r; if (x > 54 && x < w - 54 && y > 54 && y < h - 54) star(pen, x, y, 3 + hash(k * 7) * 6, 6, a); }
  pen.fillStyle = 'rgba(20,10,4,0.4)';
  for (let k = 0; k < 220; k += 1) pen.fillRect(hash(k * 9) * w, hash(k * 11) * h, 1 + hash(k) * 4, 1 + hash(k * 2) * 3);
}

// The floor's twelve plates of lapis, four across and three down, each a figure in brass; drawn
// again as their finish: green how rough, blue how much metal.
function plates(pen, w, h, finish) {
  const names = ['lion', 'whale', 'swan', 'scorpion', 'ship', 'bull', 'eagle', 'crab', 'serpent', 'bear', 'fish', 'hare'];
  const W = w / 4, H = h / 3, u = W / 640;
  const brass = finish ? 'rgb(0,52,250)' : '#D8A24A', lit = finish ? 'rgb(0,46,250)' : '#F4CC80';
  pen.fillStyle = finish ? 'rgb(0,58,0)' : '#0D1A48';
  pen.fillRect(0, 0, w, h);
  names.forEach((name, k) => {
    const x = (k % 4) * W, y = Math.floor(k / 4) * H;
    pen.save(); pen.beginPath(); pen.rect(x, y, W, H); pen.clip();
    if (!finish) {
      for (let j = 0; j < 260; j += 1) { const r = 2 + hash(j * 3 + k) * 34 * u; pen.fillStyle = j % 3 === 0 ? 'rgba(66,104,196,0.2)' : j % 3 === 1 ? 'rgba(2,4,18,0.28)' : 'rgba(120,150,220,0.07)'; pen.beginPath(); pen.arc(x + hash(j * 5.1 + k) * W, y + hash(j * 7.3 + k) * H, r, 0, TAU); pen.fill(); }
      pen.strokeStyle = 'rgba(190,200,230,0.22)';
      for (let j = 0; j < 7; j += 1) { pen.lineWidth = 0.8 * u; pen.beginPath(); let a = x + hash(j * 9 + k) * W, b = y; pen.moveTo(a, b); while (b < y + H) { a += (hash(a + j) - 0.5) * 50 * u; b += 24 * u; pen.lineTo(a, b); } pen.stroke(); }
      for (let j = 0; j < 90; j += 1) { pen.fillStyle = 'rgba(226,186,96,' + (0.3 + hash(j) * 0.5) + ')'; pen.fillRect(x + hash(j * 2.3 + k * 9) * W, y + hash(j * 4.1 + k * 7) * H, (1 + hash(j) * 1.6) * u, (1 + hash(j * 3) * 1.6) * u); }
    }
    pen.strokeStyle = pen.fillStyle = brass;
    for (const b of [10, H - 16]) pen.fillRect(x, y + b * 1, W, 5 * u);
    for (let j = 0; j < 30; j += 1) pen.fillRect(x + ((j + 0.5) / 30) * W - 1.2 * u, y + 10, 2.4 * u, (j % 5 ? 16 : 28) * u);
    engrave(pen, name, x + W / 2, y + H / 2, H * 0.36, { ink: brass, gold: lit, hatch: 0.55, fine: 1.7, wash: finish ? null : 'rgba(216,160,80,0.16)', weld: true });
    pen.fillStyle = brass;
    for (const s of [-1, 1]) { star(pen, x + W / 2 + s * W * 0.37, y + H / 2, 26 * u, 8, 0); star(pen, x + W / 2 + s * W * 0.27, y + H * 0.3, 9 * u, 6, 0); star(pen, x + W / 2 + s * W * 0.29, y + H * 0.72, 7 * u, 5, 0); }
    pen.fillRect(x - 2.5 * u, y, 5 * u, H); pen.fillRect(x + W - 2.5 * u, y, 5 * u, H);
    pen.restore();
  });
}

// The dome's painting, laid out from its crown: night deepening upward, a river of small stars, the
// circles and hours of a sky in gold, and its creatures; old, its gold rubbed and its blue bloomed.
function painted(pen, w) {
  const c = w / 2, r = w * 0.495;
  const g = pen.createRadialGradient(c, c, 0, c, c, r);
  g.addColorStop(0, '#0B1236'); g.addColorStop(0.5, '#13235C'); g.addColorStop(0.82, '#1D3A78'); g.addColorStop(1, '#2A4F84');
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 420; k += 1) {
    const x = hash(k * 3.7) * w, y = hash(k * 5.1) * w, q = 14 + hash(k * 7.3) * 110, b = pen.createRadialGradient(x, y, 0, x, y, q);
    b.addColorStop(0, k % 3 === 0 ? 'rgba(2,6,24,0.26)' : k % 3 === 1 ? 'rgba(70,112,190,0.13)' : 'rgba(40,90,110,0.12)'); b.addColorStop(1, 'rgba(4,8,30,0)');
    pen.fillStyle = b; pen.fillRect(x - q, y - q, 2 * q, 2 * q);
  }
  // The river of stars across it.
  for (let k = 0; k < 2600; k += 1) {
    const s = hash(k * 1.31) * 2 - 1, off = (hash(k * 2.17) + hash(k * 3.91) + hash(k * 5.71) - 1.5) * 0.3, a = 0.7;
    const x = c + (s * Math.cos(a) - (off + 0.2 * Math.sin(s * 2.4)) * Math.sin(a)) * r, y = c + (s * Math.sin(a) + (off + 0.2 * Math.sin(s * 2.4)) * Math.cos(a)) * r;
    pen.fillStyle = 'rgba(' + (k % 4 ? '196,212,244' : '244,206,130') + ',' + (0.15 + 0.5 * hash(k * 9.1)) + ')';
    pen.beginPath(); pen.arc(x, y, 0.5 + 1.5 * hash(k * 7.7) ** 3, 0, TAU); pen.fill();
  }
  const gold = '#DDA94E';
  const ring = (q, wide, alpha, x = c, y = c) => { pen.globalAlpha = alpha; pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r * q, 0, TAU); pen.stroke(); pen.globalAlpha = 1; };
  pen.strokeStyle = gold;
  for (const [q, wide, alpha] of [[0.3, 1.6, 0.55], [0.55, 1.6, 0.5], [0.8, 1.6, 0.4], [0.955, 2.4, 0.9], [0.975, 1.2, 0.8]]) ring(q, wide, alpha);
  ring(0.62, 2.2, 0.6, c + r * 0.14, c - r * 0.07); ring(0.6, 1, 0.5, c + r * 0.14, c - r * 0.07);
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.globalAlpha = 0.34; pen.lineWidth = 1.1; pen.beginPath(); pen.moveTo(c + Math.sin(a) * r * 0.12, c - Math.cos(a) * r * 0.12); pen.lineTo(c + Math.sin(a) * r * 0.955, c - Math.cos(a) * r * 0.955); pen.stroke(); pen.globalAlpha = 1; }
  pen.fillStyle = gold;
  for (let k = 0; k < 360; k += 1) { const a = (k / 360) * TAU, long = k % 15 ? 5 : 12; pen.save(); pen.translate(c + Math.sin(a) * r * 0.955, c - Math.cos(a) * r * 0.955); pen.rotate(a); pen.fillRect(-0.8, 0, 1.6, long); pen.restore(); }
  for (let k = 0; k < 760; k += 1) { const a = hash(k * 1.9) * TAU, q = Math.sqrt(hash(k * 4.3)) * r * 0.94, s = 1.5 + 5 * hash(k * 8.7) ** 5; pen.globalAlpha = 0.55 + 0.45 * hash(k); star(pen, c + Math.sin(a) * q, c - Math.cos(a) * q, s * 1.6, s > 3 ? 8 : 4, a); }
  pen.globalAlpha = 1;
  const figure = (name, a, q, s) => engrave(pen, name, c + Math.sin(a) * r * q, c - Math.cos(a) * r * q, r * s, { turn: a + Math.PI, ink: '#D9A44A', gold: '#FFE2A0', wash: 'rgba(130,165,235,0.13)', hatch: 0.4, weld: true, fine: 1.8 });
  ['swan', 'lion', 'ship', 'whale', 'eagle', 'bull', 'scorpion', 'hare', 'bear', 'fish', 'lyre', 'serpent'].forEach((name, k) => figure(name, ((k + 0.5) / 12) * TAU, 0.76, 0.135));
  ['crown', 'goblet', 'crab', 'box', 'lyre'].forEach((name, k) => figure(name, (k / 5) * TAU + 1.1, 0.42, 0.09));
  // Time's work on it: fine cracks, and gold worn away in patches.
  pen.strokeStyle = 'rgba(3,6,20,0.4)';
  for (let k = 0; k < 40; k += 1) { let x = hash(k * 13) * w, y = hash(k * 17) * w; pen.lineWidth = 0.7; pen.beginPath(); pen.moveTo(x, y); for (let j = 0; j < 14; j += 1) { x += (hash(k * 3 + j) - 0.5) * 34; y += (hash(k * 7 + j) - 0.5) * 34; pen.lineTo(x, y); } pen.stroke(); }
  for (let k = 0; k < 130; k += 1) { const x = hash(k * 23) * w, y = hash(k * 29) * w, q = 8 + hash(k) * 46, b = pen.createRadialGradient(x, y, 0, x, y, q); b.addColorStop(0, 'rgba(20,36,84,0.5)'); b.addColorStop(1, 'rgba(20,36,84,0)'); pen.fillStyle = b; pen.fillRect(x - q, y - q, 2 * q, 2 * q); }
}

// The star globe's skin, unrolled.
function starry(pen, w, h) {
  pen.fillStyle = '#1B3A80'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 120; k += 1) { pen.fillStyle = k % 2 ? 'rgba(6,12,40,0.2)' : 'rgba(110,150,220,0.09)'; pen.beginPath(); pen.arc(hash(k * 3) * w, hash(k * 5) * h, 6 + hash(k) * 40, 0, TAU); pen.fill(); }
  pen.strokeStyle = 'rgba(232,190,110,0.5)'; pen.lineWidth = 1.4;
  for (let k = 0; k < 12; k += 1) { pen.beginPath(); pen.moveTo((k / 12) * w, 0); pen.lineTo((k / 12) * w, h); pen.stroke(); }
  for (let k = 1; k < 6; k += 1) { pen.beginPath(); pen.moveTo(0, (k / 6) * h); pen.lineTo(w, (k / 6) * h); pen.stroke(); }
  pen.fillStyle = '#F2D08A';
  for (let k = 0; k < 260; k += 1) star(pen, hash(k * 1.7) * w, h * (0.08 + 0.84 * hash(k * 4.1)), 1.6 + 4 * hash(k * 9) ** 4, 6, k);
  ['lion', 'whale', 'swan', 'bull', 'ship', 'bear', 'scorpion', 'hare'].forEach((name, k) => engrave(pen, name, ((k + 0.5) / 8) * w, h * (k % 2 ? 0.36 : 0.63), 70, { ink: '#E8BE6E', gold: '#FFF0C0', wash: 'rgba(130,170,240,0.22)', hatch: 0.4, fine: 1.5, weld: true }));
}

// The wall's pictures on one sheet: the two skies across its top; under them the moon, a comet and
// the wanderers in their rounds.
function pictures(pen, w, h) {
  pen.save(); pen.beginPath(); pen.rect(0, 0, w, h / 2); pen.clip();
  pen.save(); pen.scale(1, (h / 2) / 740); hemispheres(pen, w, 740); pen.restore();
  pen.restore();
  const W = w / 3, H = h / 2, ink = '#33200E';
  for (let k = 0; k < 3; k += 1) {
    const x0 = k * W, y0 = H, x = x0 + W / 2, y = y0 + H * 0.46;
    pen.save(); pen.beginPath(); pen.rect(x0, y0, W, H); pen.clip();
    pen.fillStyle = k === 1 ? '#16204A' : '#E0CB9C'; pen.fillRect(x0, y0, W, H);
    for (let j = 0; j < 50; j += 1) { const a = x0 + hash(j * 3 + k) * W, b = y0 + hash(j * 5 + k) * H, r = 10 + hash(j * 7) * 50, g = pen.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, k === 1 ? 'rgba(60,90,170,0.16)' : 'rgba(130,84,30,0.13)'); g.addColorStop(1, 'rgba(130,84,30,0)'); pen.fillStyle = g; pen.fillRect(a - r, b - r, 2 * r, 2 * r); }
    const tone = k === 1 ? '#E0B868' : ink;
    pen.strokeStyle = pen.fillStyle = tone;
    pen.lineWidth = 3; pen.strokeRect(x0 + 13, y0 + 13, W - 26, H - 26); pen.lineWidth = 1; pen.strokeRect(x0 + 20, y0 + 20, W - 40, H - 40);
    const line = (a, b, r) => { pen.beginPath(); pen.arc(a, b, r, 0, TAU); pen.stroke(); };
    if (k === 0) {
      const r = 132, g = pen.createRadialGradient(x - 40, y - 40, 10, x, y, r);
      g.addColorStop(0, '#F6E8C4'); g.addColorStop(0.7, '#CDB07C'); g.addColorStop(1, '#8E6C40');
      pen.fillStyle = g; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
      pen.strokeStyle = ink; pen.lineWidth = 1.8; line(x, y, r); pen.lineWidth = 0.8; line(x, y, r + 7);
      pen.fillStyle = 'rgba(70,44,20,0.35)';
      for (const [a, b, q] of [[-40, -50, 34], [10, -62, 26], [-62, 0, 38], [40, -30, 24], [58, 14, 22], [-10, -14, 22]]) { pen.beginPath(); pen.ellipse(x + a, y + b, q, q * 0.76, a, 0, TAU); pen.fill(); }
      for (let j = 0; j < 90; j += 1) { const a = hash(j * 2.1) * TAU, q = Math.sqrt(hash(j * 3.7)) * r * 0.93, s = 2 + hash(j * 5) ** 3 * 13; pen.lineWidth = 1; pen.strokeStyle = 'rgba(51,32,14,0.75)'; line(x + Math.cos(a) * q, y + Math.sin(a) * q, s); pen.fillStyle = 'rgba(51,32,14,0.3)'; pen.beginPath(); pen.arc(x + Math.cos(a) * q - s * 0.2, y + Math.sin(a) * q, s * 0.8, 1, 4.2); pen.fill(); }
    } else if (k === 1) {
      for (let j = 0; j < 110; j += 1) star(pen, x0 + 24 + hash(j * 1.9) * (W - 48), y0 + 24 + hash(j * 4.3) * (H - 48), 1 + 4 * hash(j * 8) ** 4, 6, j);
      for (let j = 0; j < 90; j += 1) { const s = hash(j * 2.7) - 0.5, long = 220 + hash(j) * 130; pen.globalAlpha = 0.12 + 0.3 * hash(j * 3); pen.lineWidth = 0.8 + hash(j) * 1.4; pen.beginPath(); pen.moveTo(x + 62, y + 96); pen.quadraticCurveTo(x + 20 + s * 40, y - 10, x + 62 - long * 0.62 + s * 130, y + 96 - long); pen.stroke(); }
      pen.globalAlpha = 1; pen.fillStyle = '#FFF0C8'; star(pen, x + 62, y + 96, 30, 12, 0.2); pen.beginPath(); pen.arc(x + 62, y + 96, 14, 0, TAU); pen.fill();
    } else {
      pen.lineWidth = 1.1;
      [22, 40, 60, 84, 108, 134].forEach((r, j) => { line(x, y, r); const a = j * 2.3 + 0.6; pen.beginPath(); pen.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4 + j * 1.3, 0, TAU); pen.fillStyle = ['#8A3A1E', '#C8963C', '#2E5A8A', '#A83A22', '#B8864A', '#6A7A4A'][j]; pen.fill(); pen.stroke(); });
      pen.fillStyle = '#C88A2C'; star(pen, x, y, 18, 16, 0); pen.beginPath(); pen.arc(x, y, 8, 0, TAU); pen.fill();
      for (let j = 0; j < 72; j += 1) { const a = (j / 72) * TAU; pen.beginPath(); pen.moveTo(x + Math.cos(a) * 140, y + Math.sin(a) * 140); pen.lineTo(x + Math.cos(a) * (j % 6 ? 145 : 151), y + Math.sin(a) * (j % 6 ? 145 : 151)); pen.stroke(); }
    }
    pen.fillStyle = tone; pen.textAlign = 'center'; pen.font = '600 25px ' + SERIF;
    pen.fillText(['LVNA', 'COMETES', 'ERRANTES'][k], x, y0 + H - 52);
    pen.font = 'italic 14px ' + SERIF; pen.fillText(['facies aversa', 'anno incerto visus', 'in orbibus suis'][k], x, y0 + H - 32);
    pen.restore();
  }
}

// Six glass plates, dark sky on pale: spirals, a cluster, a comet, a ringed world, a field, a nebula.
function exposed(pen, w, h) {
  const W = w / 3, H = h / 2;
  for (let k = 0; k < 6; k += 1) {
    const x0 = (k % 3) * W, y0 = Math.floor(k / 3) * H, x = x0 + W / 2, y = y0 + H / 2;
    const g = pen.createRadialGradient(x, y, 10, x, y, W * 0.75);
    g.addColorStop(0, ['#F6D9A4', '#D8E2E6', '#F2D6A8', '#CFDDE2', '#F4DEB2', '#E6D8C0'][k]); g.addColorStop(1, ['#B07C42', '#6E8A98', '#A8743E', '#64808E', '#B48448', '#8E7050'][k]);
    pen.save();
    pen.beginPath(); pen.rect(x0 + 3, y0 + 3, W - 6, H - 6); pen.clip();
    pen.fillStyle = g; pen.fillRect(x0, y0, W, H);
    pen.fillStyle = 'rgba(20,10,8,0.8)';
    const spot = (a, b, r) => { pen.beginPath(); pen.arc(a, b, r, 0, TAU); pen.fill(); };
    for (let j = 0; j < 110; j += 1) spot(x0 + hash(j * 3 + k * 77) * W, y0 + hash(j * 5 + k * 31) * H, 0.5 + 2.4 * hash(j * 7 + k) ** 6);
    if (k === 0 || k === 4) for (let arm = 0; arm < 2; arm += 1) for (let j = 0; j < 420; j += 1) { const u = j / 420, a = u * 7.5 + arm * Math.PI + (hash(j) - 0.5) * 0.7, r = 8 + u * 84; pen.globalAlpha = 0.5 * (1 - u) + 0.08; spot(x + Math.cos(a + k) * r, y + Math.sin(a + k) * r * (k ? 0.42 : 0.75), 3.4 * (1 - u) + 0.8); }
    if (k === 1) for (let j = 0; j < 420; j += 1) { const a = hash(j * 3.1) * TAU, r = 80 * hash(j * 1.7) ** 1.8; pen.globalAlpha = 0.75; spot(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.7 + hash(j) * 1.6); }
    if (k === 2) for (let j = 0; j < 260; j += 1) { const u = hash(j * 2.3); pen.globalAlpha = 0.16 * (1 - u) + 0.02; spot(x - 60 + u * 150, y + 46 - u * 90 + (hash(j) - 0.5) * 50 * u, 6 + u * 10); }
    if (k === 3) { pen.globalAlpha = 0.85; spot(x, y, 30); pen.strokeStyle = 'rgba(20,10,8,0.7)'; for (const r of [48, 55, 66]) { pen.lineWidth = r === 55 ? 6 : 3; pen.beginPath(); pen.ellipse(x, y, r, r * 0.28, -0.35, 0, TAU); pen.stroke(); } }
    if (k === 5) for (let j = 0; j < 200; j += 1) { const a = hash(j * 3) * TAU, r = 30 + hash(j * 5) * 44; pen.globalAlpha = 0.09; spot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 5 + hash(j) * 13); }
    pen.globalAlpha = 1;
    pen.strokeStyle = '#7A1810'; pen.lineWidth = 2;
    if (k !== 1) { pen.beginPath(); pen.arc(x + 50 - k * 14, y - 38 + k * 8, 12, 0, TAU); pen.stroke(); }
    pen.fillStyle = '#7A1810'; pen.font = 'italic 17px ' + SERIF; pen.fillText(['M 31 b', 'xiii', '12. iv.', 'P. 7', 'no. 27', 'Med. C.'][k], x0 + 14, y0 + H - 14);
    pen.restore();
  }
}
