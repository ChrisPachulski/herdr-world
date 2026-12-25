// The laundry, behind its sonic door (kit.js has the room's coordinates): a landing hung in a tall
// bright well, a rose window across from the door, nine hundred years of clothes on lines strung over the
// void; and five metres down an iron stair, under the corridors, a vaulted wash-house on coral columns,
// its great copper under the well, a range of coppers over their fires, stone troughs, and a drum as big
// as a room at the far end. laundry-light.js lights it, laundry-cloth.js lets its washing hang,
// laundry-shapes.js has its shapes and skins.
import { THREE, std, basic, canvasTex, shell, shadows, tiling, panel, scatter, FLOOR_UP } from './kit.js';
import { roundel } from '../../kit.js';
import { loadProp, placed } from '../../props/props.js';
import { washLight, selfSeen, steamBank, steam, WELL, HALL, AISLES, BAYS, SHAFTS, LANDING, GALLERY, COPPER, ROSE, RINGS, BARS, PANES, FIRES } from './laundry-light.js';
import { morningView } from './laundry-morning.js';
import { clock } from './orbits.js';
import { pockets, stains } from './laundry-pockets.js';
import { CLOTH, cloth, clothes, scarf, sheet, thrown, garment, legs, sock, longScarf } from './laundry-cloth.js';
import { haberdashery, drumBoard, weather, notices, sockBoard, tools, ironShelf, drain, airer, roseBlocks, washDays, changeHere, railThings } from './laundry-walls.js';
import {
  TAU, V, surface, sweep, lathe, facing, cut, rounded, block, outline, soften, seenHeap, standing, blotch, PRINT, print, prints, grain, sandstone, bricks, weave, suds, embers,
  leaning, COURSE, glazedBrick, herring, FLAG, flags, encaustic, patina, chequer,
} from './laundry-shapes.js';

const RISE = HALL.crown - HALL.spring;
const ARC = (u) => Math.sqrt(Math.max(0, 1 - u * u));
// The stair (plan.js has its floors): eight treads down along the door's wall to a small landing in the
// corner, then twenty along the well's side to the hall.
const TREADS = { go: 0.225, up: 5 / 28, first: 8, second: 20, x0: -4.2, x1: -2.8, z0: -0.56, z1: -2.28, turn: -(5 / 28) * 8 };
// The corners of every place an eye can stand, for leaving out what none can see.
const EYES = [[-6.5, -1], [5.5, -1], [-6.5, -13], [5.5, -13]].flatMap(([x, z]) => [-3.65, -3.05].map((y) => [x, y, z]))
  .concat([[-4.1, -0.9], [3.1, -0.9], [-4.1, -2.2], [3.1, -4.1], [2.2, -4.1], [0, 1.5]].flatMap(([x, z]) => [1.35, 1.95].map((y) => [x, y, z])), [[-4, 0.1, -1.5], [-3.5, -1.5, -4], [0, -3, -0.9]]);

// The places down in the hall alone, for what stands there: between x0 and x1, from z0 back to z1, and whether the stair and the landing look on it too.
const below = (x0, x1, z0, z1, above = false) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].flatMap(([x, z]) => [-3.65, -3.05].map((y) => [x, y, z])).concat(above ? EYES.slice(8) : []);

export function build(ctx) {
  const { room, mats, plain } = ctx;
  const light = washLight(ctx);
  const skin = (w, h, draw, per = 0, up = per) => { const made = canvasTex(w, h, draw); if (per) tiling(made, per, up); return made; };
  const rough = (w, h, draw, per, up = per, strength = 2.4) => { const made = plain ? null : leaning(w, h, draw, strength); if (made) made.repeat.set(1 / per, 1 / up); return made; };
  const both = { side: THREE.DoubleSide };
  // A material with its picture, and the lean of its surface.
  const clad = (o, map, normal = null, how = {}, deep = 1) => {
    const made = std(o.color ?? '#FFFFFF', { rough: 0.6, flat: false, ...o });
    made.map = map;
    if (normal) { made.normalMap = normal; made.normalScale.set(deep, deep); }
    return light(made, how);
  };

  ///////////////
  // What it is made of
  ///////////////

  const cream = clad({ rough: 0.2 }, skin(768, 768, glazedBrick('cream', false), COURSE), rough(384, 384, glazedBrick('cream', true), COURSE), { mirror: 0.95 });
  const green = clad({ rough: 0.16 }, skin(1024, 1024, glazedBrick('green', false), COURSE), rough(512, 512, glazedBrick('green', true), COURSE), { mirror: 1.15 });
  const tile = clad({ rough: 0.33 }, skin(648, 648, herring(false), 1), rough(384, 384, herring(true), 1), { mirror: 0.8 });
  for (const t of [tile.map, tile.normalMap]) if (t) t.rotation = Math.PI / 4;
  const paving = clad({ rough: 0.4 }, skin(896, 896, flags(false), FLAG), rough(448, 448, flags(true), FLAG, FLAG, 2.0), { wet: true });
  const mosaic = clad({ rough: 0.26 }, skin(448, 448, encaustic(false), 0.8), rough(256, 256, encaustic(true), 0.8), { mirror: 0.9 });
  const stone = clad({ rough: 0.62, ...both }, skin(256, 256, sandstone, 0.6), rough(256, 256, sandstone, 0.6), { mirror: 0.5 });
  const brick = clad({ rough: 0.86 }, skin(384, 384, bricks, 0.9, 0.6), rough(256, 256, bricks, 0.9, 0.6, 3), {});
  const grained = skin(256, 256, grain, 0.5);
  const wood = clad({ rough: 0.6 }, grained, null, { mirror: 0.3 });
  const dark = clad({ rough: 0.36, color: '#7C5A44' }, grained, null, { mirror: 0.8 });
  const basketry = skin(256, 256, weave);
  basketry.wrapS = basketry.wrapT = THREE.RepeatWrapping;
  const wicker = clad({ rough: 0.6, ...both }, basketry, null, {});
  const wash = skin(...CLOTH, clothes);
  const fabric = clad({ rough: 0.94, ...both }, wash, null, { through: 0.95, sway: 'cloth', thread: true, mirror: 0 });
  const linen = clad({ rough: 0.94, ...both }, wash, null, { through: 0.5, thread: true, mirror: 0 });
  const knit = clad({ rough: 0.96, ...both }, skin(128, 1024, scarf), null, { through: 0.6, sway: 'cloth', mirror: 0 });
  knit.map.wrapT = THREE.RepeatWrapping;
  const printed = clad({ rough: 0.5 }, skin(PRINT, PRINT, prints), null, { mirror: 0.3 });
  const plainly = (color, o, how) => light(std(color, { flat: false, ...o }), how);
  const brass = plainly('#E8C684', { rough: 0.2, metal: 0.95 }, { mirror: 1.15, tarnish: 0.6 });
  const bronze = plainly('#94724C', { rough: 0.34, metal: 0.8 }, { mirror: 1.3, tarnish: 0.6 });
  const pipe = plainly('#E2B49C', { rough: 0.32, metal: 0.8 }, { mirror: 1.25, tarnish: 0.55 });
  const copperMap = skin(768, 384, patina);
  copperMap.wrapS = THREE.RepeatWrapping;
  const beaten = plain ? null : leaning(384, 384, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 1500; k += 1) { const [x, y, q] = [((k % 50) + 0.5 * (Math.floor(k / 50) % 2) + 0.5 * scatter(k * 1.7 + 3)) * (w / 50), (Math.floor(k / 50) + 0.6 * scatter(k * 2.9 + 5)) * (h / 30), 10 + 4 * scatter(k + 8)]; for (const dx of [-w, 0, w]) { const g = pen.createRadialGradient(x + dx, y, 0, x + dx, y, q); g.addColorStop(0, 'rgba(90,90,90,0.6)'); g.addColorStop(0.8, 'rgba(150,150,150,0.3)'); g.addColorStop(1, 'rgba(128,128,128,0)'); pen.fillStyle = g; pen.fillRect(x + dx - q, y - q, q * 2, q * 2); } }
  }, 1.6);
  if (beaten) beaten.repeat.set(2, 1);
  const copper = clad({ rough: 0.5, metal: 0.55, ...both }, copperMap, beaten, { patina: true, mirror: 1.7 }, 0.6);
  const iron = plainly('#2A2624', { rough: 0.42, metal: 0.5 }, { mirror: 0.9 });
  const cast = plainly('#2A5244', { rough: 0.32, metal: 0.15 }, { mirror: 0.9, tarnish: 0.7 });   // the stair, the rails and the mangle: green paint worn to the iron
  const tread = clad({ rough: 0.4, metal: 0.55, color: '#C8BEB0' }, skin(256, 256, chequer, 0.24), rough(256, 256, chequer, 0.24, 0.24, 3), { mirror: 0.8 });
  const ivory = plainly('#DACDA8', { rough: 0.24 }, { mirror: 0.8, tarnish: 0.5 });
  const teal = plainly('#447A70', { rough: 0.24 }, { mirror: 0.8, tarnish: 0.5 });
  const steel = plainly('#A8AAA6', { rough: 0.26, metal: 0.85 }, { mirror: 1.1 });
  const rope = plainly('#A88A5C', { rough: 0.95 });
  const milk = plainly('#EAE2D0', { rough: 0.2 }, { mirror: 0.8 });
  const blue = plainly('#24509E', { rough: 0.08, emissive: '#081A40' }, { mirror: 1.4 });
  const amber = plainly('#A05410', { rough: 0.1, emissive: '#3A1A02' }, { mirror: 1.4 });
  const leaf = plainly('#86AC48', { rough: 0.6, ...both });
  const canvasRed = plainly('#A8241A', { rough: 0.85, ...both });
  const limb = std('#EDE8E0', { rough: 0.82, flat: false });
  limb.map = limb.bumpMap = mats.coral.map;
  limb.bumpScale = 3.2;
  limb.color.multiplyScalar(1.25);
  light(limb);
  const fins = std('#FFFFFF', { rough: 0.5, metal: 0.4, flat: false, emissive: '#3A2612' });
  fins.map = fins.bumpMap = fins.emissiveMap = mats.fins.map;
  fins.bumpScale = 3;
  light(fins);
  const glass = plainly('#9CC4B0', { rough: 0.05, opacity: 0.3 }, { mirror: 3 });
  glass.depthWrite = false;
  const water = plainly('#5E8078', { rough: 0.04 }, { mirror: 2.4 });
  const foam = clad({ rough: 0.4 }, skin(256, 256, suds(false)), rough(256, 256, suds(false), 1, 1, 3), { mirror: 0.6 });
  const bulb = basic('#FFE2AE');
  const ember = basic('#FFFFFF');
  ember.map = canvasTex(128, 128, (pen, w, h) => { pen.scale(2, 2); embers(pen, w / 2, h / 2); });

  const pile = seenHeap(room, EYES);
  const put = standing(pile, [0, 0, 0]);
  const cellar = new THREE.Group();                                          // the hall, its floor at its own nought
  cellar.position.y = HALL.floor;
  room.add(cellar);
  const dusk = shadows(cellar);
  const dusky = shadows(room);
  const D = HALL.floor;

  // The washing, joined as one, each piece keeping how far it hangs below its line and its own time.
  const washing = new Map();
  const hang = (material, made, at, turn = 0, phase = 0, size = 1) => {
    const own = made.clone().applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(size, size, size)));
    for (let i = 1; i < own.attributes.hung.array.length; i += 2) own.attributes.hung.array[i] = phase;
    if (!washing.has(material)) washing.set(material, []);
    washing.get(material).push(own);
  };


  ///////////////
  // The walls, floors and vaults
  ///////////////

  function flatFace(material, shape, at, turn, segs = 24) { put(material, new THREE.ShapeGeometry(shape, segs), at, [0, turn, 0]); }

  function architecture() {
    // The throat, and the hall's floor.
    shell(ctx, { floor: null, ceiling: null, sides: null, throat: green });
    pile.put(mosaic, panel(ctx.c.w, 0.52).rotateX(-Math.PI / 2), [0, FLOOR_UP, -0.25]);
    // The well's four walls: the door's, the window's on its arches, and the two sides, each on one.
    const over = (x) => WELL.spring + WELL.rise * ARC((x - WELL.mid) / 4);
    const head = (s, from, to, flip = 1) => { for (let i = 0; i <= 28; i += 1) { const x = from + ((to - from) * i) / 28; s.lineTo(x * flip, over(x)); } };
    const foot = (s, stops, flip = 1) => { for (let k = 0; k + 1 < stops.length; k += 1) for (let i = k ? 1 : 0; i <= 12; i += 1) { const u = -Math.cos((i / 12) * Math.PI); const x = (stops[k] + stops[k + 1]) / 2 + (u * (stops[k + 1] - stops[k])) / 2; s[!k && !i ? 'moveTo' : 'lineTo'](x * flip, HALL.spring + RISE * ARC(u)); } };
    const far = new THREE.Shape();
    foot(far, AISLES.slice(1, 5));
    head(far, WELL.x1, WELL.x0);
    far.closePath();
    far.holes.push(new THREE.Path().absarc(ROSE.x, ROSE.y, ROSE.r, 0, TAU, true));
    flatFace(cream, far, [0, 0, WELL.z1], 0, 48);
    const near = new THREE.Shape();
    near.moveTo(-WELL.x0, HALL.lid - 0.1).lineTo(-WELL.x0, WELL.spring);
    head(near, WELL.x0, WELL.x1, -1);
    near.lineTo(-WELL.x1, HALL.lid - 0.1).closePath();
    const way = ctx.c.w / 2;
    near.holes.push(new THREE.Path().moveTo(-way, 0).lineTo(way, 0).lineTo(way, ctx.c.t).lineTo(-way, ctx.c.t).closePath());
    flatFace(cream, near, [0, 0, WELL.z0], Math.PI);
    for (const s of [-1, 1]) {
      const side = new THREE.Shape();
      foot(side, [0.5, 4.5], -s);
      side.lineTo(4.5 * -s, WELL.spring + 0.02).lineTo(0.5 * -s, WELL.spring + 0.02).closePath();
      flatFace(cream, side, [s < 0 ? WELL.x0 : WELL.x1, 0, 0], (-s * Math.PI) / 2);
    }
    // Its barrel vault, and the coral that holds it.
    const span = Math.PI / 2;
    put(tile, surface(24, 1, (u, v) => { const a = (u * 2 - 1) * span; return [WELL.mid - Math.sin(a) * 4, WELL.spring + Math.cos(a) * WELL.rise, WELL.z0 - v * 4]; }, { uv: (u, v) => [v * 4, (u * 2 - 1) * 6.4] }));
    for (const [k, z] of [-0.6, -2.5, -4.4].entries()) {
      const line = [[WELL.x0 + 0.02, -0.3, z], [WELL.x0 + 0.05, 0.9, z], ...Array.from({ length: 13 }, (_, i) => { const a = ((i / 12) * 2 - 1) * span * 0.96; return [WELL.mid + Math.sin(a) * 3.95, WELL.spring + 0.06 + Math.cos(a) * (WELL.rise - 0.06), z]; }), [WELL.x1 - 0.05, 0.9, z], [WELL.x1 - 0.02, -0.3, z]];
      put(limb, grown(line, (u) => { const e = Math.abs(u * 2 - 1); return 0.085 + 0.075 * e ** 3 + 0.05 * Math.max(0, e - 0.9) * 10; }, { segs: 20, sides: 7, seed: k * 2.7 + 1 }));
    }
    const { frame, lens } = roundel(0.36, 0.05);
    // Glass of its own, for the steam is laid on it (steamBank); its colour stays the ship's one, which swells and dims.
    const glow = mats.lens.clone();
    glow.color = mats.lens.color;
    const inset = (x, y, z, look, size = 1) => {
      const place = new THREE.Object3D();
      place.position.set(x, y, z);
      place.lookAt(x + look[0], y + look[1], z + look[2]);
      place.scale.setScalar(size);
      place.updateMatrix();
      put(fins, frame.clone().applyMatrix4(place.matrix));
      put(glow, lens.clone().applyMatrix4(place.matrix));
    };
    for (const z of [-1.55, -3.45]) for (const a of [-1.0, -0.5, 0, 0.5, 1.0]) {
      const n = V(-Math.sin(a) / 4, -Math.cos(a) / WELL.rise, 0).normalize();
      inset(WELL.mid + Math.sin(a) * 4 + n.x * 0.004, WELL.spring + Math.cos(a) * WELL.rise + n.y * 0.004, z, [n.x, n.y, 0], 1.1);
    }
    // String courses round the well, and the green dado where one walks by it.
    const bar = (y, high, proud, m) => {
      for (const s of [-1, 1]) put(m, block(4, high, proud, Math.min(high, proud) * 0.3), [s < 0 ? WELL.x0 + proud / 2 : WELL.x1 - proud / 2, y, -2.5], [0, Math.PI / 2, 0]);
      put(m, block(8, high, proud, Math.min(high, proud) * 0.3), [WELL.mid, y, WELL.z1 + proud / 2]);
      if (y > 2.2 || y < 0) put(m, block(8, high, proud, Math.min(high, proud) * 0.3), [WELL.mid, y, WELL.z0 - proud / 2]);
      else for (const [x0, x1] of [[WELL.x0, -way - 0.1], [way + 0.1, WELL.x1]]) put(m, block(x1 - x0, high, proud, Math.min(high, proud) * 0.3), [(x0 + x1) / 2, y, WELL.z0 - proud / 2]);
    };
    bar(-0.42, 0.2, 0.13, stone);
    bar(-0.29, 0.05, 0.17, brass);
    bar(0.52, 0.06, 0.05, green);
    for (const [x0, x1] of [[WELL.x0, -way], [way, WELL.x1]]) pile.put(green, panel(x1 - x0, COURSE), [(x0 + x1) / 2, COURSE / 2, WELL.z0 - 0.012], [0, Math.PI, 0]);
    pile.put(green, panel(4, COURSE), [WELL.x1 - 0.012, COURSE / 2, -2.5], [0, -Math.PI / 2, 0]);
    pile.put(green, panel(4, COURSE), [WELL.x0 + 0.012, COURSE / 2, -2.5], [0, Math.PI / 2, 0]);
    // A flue breast in the corner by the door, with the string courses carried round it; the first rib springs from its cap.
    const [px, pz, pw, pd] = [WELL.x0 + 0.35, WELL.z0 - 0.26, 0.72, 0.54];
    for (const [m, y0, y1] of [[cream, TREADS.turn, 0], [green, 0, COURSE], [cream, COURSE, WELL.spring + 0.02]]) {
      pile.put(m, panel(pw, y1 - y0), [px, (y0 + y1) / 2, pz - pd / 2], [0, Math.PI, 0]);
      pile.put(m, panel(pd, y1 - y0), [px + pw / 2, (y0 + y1) / 2, pz], [0, Math.PI / 2, 0]);
    }
    for (const [m, y, high, proud] of [[stone, -0.42, 0.2, 0.05], [brass, -0.29, 0.05, 0.07], [green, 0.52, 0.06, 0.05], [stone, WELL.spring + 0.06, 0.12, 0.07]]) put(m, block(pw + proud * 2, high, pd + proud * 2, 0.014), [px, y, pz]);
    // The door's own case, in bronze and stone.
    for (const s of [-1, 1]) put(stone, block(0.16, ctx.c.t, 0.09, 0.02), [s * (way + 0.08), ctx.c.t / 2, WELL.z0 - 0.04]);
    put(stone, block(ctx.c.w + 0.5, 0.2, 0.12, 0.03), [0, ctx.c.t + 0.1, WELL.z0 - 0.055]);

    pile.seenFrom(below(-6.6, 5.6, -0.9, -13.1, false).concat([[-3.5, -1.5, -3], [-3.5, 0.1, -2], [-4, 0.1, -1.0]]));
    // The hall: its walls in green below and cream above, its vaults, and the columns they grow from.
    const long = HALL.z0 - HALL.z1;
    const wide = HALL.x1 - HALL.x0;
    const tall = HALL.lid - D;
    const mx = (HALL.x0 + HALL.x1) / 2;
    const mz = (HALL.z0 + HALL.z1) / 2;
    for (const [w, x, z, turn] of [[long, HALL.x0, mz, 1], [long, HALL.x1, mz, -1], [wide, mx, HALL.z1, 0], [wide, mx, HALL.z0, 2]]) {
      const n = [[0, 1], [1, 0], [0, -1], [-1, 0]][(turn + 4) % 4];
      pile.put(green, panel(w, COURSE), [x, D + COURSE / 2, z], [0, (turn * Math.PI) / 2, 0]);
      pile.put(cream, panel(w, tall - COURSE), [x, D + (tall + COURSE) / 2, z], [0, (turn * Math.PI) / 2, 0]);
      put(brass, block(w, 0.035, 0.05, 0.01), [x + n[0] * 0.02, D + COURSE + 0.01, z + n[1] * 0.02], [0, (turn * Math.PI) / 2, 0]);
      put(stone, block(w, 0.16, 0.07, 0.025), [x + n[0] * 0.03, D + 0.08, z + n[1] * 0.03], [0, (turn * Math.PI) / 2, 0]);
    }
    const web = [];
    const bays = [];
    for (let i = 0; i < 5; i += 1) for (let j = 0; j < 4; j += 1) if (j > 0 || i === 0 || i === 4) bays.push([AISLES[i], AISLES[i + 1], BAYS[j], BAYS[j + 1], i, j]);
    for (const [x0, x1, z0, z1] of bays) {
      const [cx, cz, a, b] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z0 - z1) / 2];
      for (const [along, s] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
        const m = 8;
        web.push(surface(m, 1, (p, q) => {
          const u = -Math.cos(p * Math.PI);                                  // across the arch, close together at its haunches
          const v = s * (Math.abs(u) + (1 - Math.abs(u)) * q);
          const y = HALL.spring + RISE * ARC(u);
          return along === 'z' ? [cx + u * a, y, cz + v * b] : [cx + v * a, y, cz + u * b];
        }, { uv: (p, q) => { const u = -Math.cos(p * Math.PI); const v = s * (Math.abs(u) + (1 - Math.abs(u)) * q); return [Math.asin(u) * (along === 'z' ? a : b) * 1.25, v * (along === 'z' ? b : a)]; } }));
      }
    }
    vaulted(web);
    const rib = (from, to, thin, seed, segs = 8) => {
      const line = Array.from({ length: 11 }, (_, i) => { const u = -Math.cos((i / 10) * Math.PI) * 0.995; return [from[0] + ((to[0] - from[0]) * (u + 1)) / 2, HALL.spring - 0.02 + (RISE - 0.03) * ARC(u), from[1] + ((to[1] - from[1]) * (u + 1)) / 2]; });
      put(limb, grown(line, (u) => thin * (1 + 1.3 * Math.abs(u * 2 - 1) ** 4), { segs, sides: 3, seed, half: true }));
    };
    bays.forEach(([x0, x1, z0, z1], k) => { rib([x0, z0], [x1, z1], 0.042, k * 1.3); rib([x0, z1], [x1, z0], 0.042, k * 1.9 + 4); });
    for (const z of BAYS.slice(1, 4)) for (let i = 0; i < 5; i += 1) rib([AISLES[i], z], [AISLES[i + 1], z], z === WELL.z1 && i > 0 && i < 4 ? 0.1 : 0.07, i + z);
    for (const x of AISLES.slice(1, 5)) for (let j = 1; j < 4; j += 1) rib([x, BAYS[j]], [x, BAYS[j + 1]], 0.07, j + x);
    for (const x of [WELL.x0, WELL.x1]) rib([x, WELL.z0], [x, WELL.z1], 0.1, x, 14);
    // Where the ribs come to a wall they run on down it to the floor, half sunk in it.
    const buttress = (x, z, nx, nz, k, low = D - 0.05) => put(limb, grown([[x, low, z], [x + nx * 0.02, low + (HALL.spring - low) * 0.35, z + nz * 0.02], [x + nx * 0.01, low + (HALL.spring - low) * 0.7, z + nz * 0.01], [x + nx * 0.03, HALL.spring + 0.05, z + nz * 0.03], [x + nx * 0.02, HALL.spring + 0.45, z + nz * 0.02]], (u) => 0.12 + 0.09 * Math.max(0, 1 - u * 5) + 0.05 * Math.exp(-(((u - 0.82) / 0.14) ** 2)), { segs: 7, sides: 5, seed: k * 2.1 }));
    BAYS.slice(1, 4).forEach((z, k) => { buttress(HALL.x0, z, 1, 0, k); buttress(HALL.x1, z, -1, 0, k + 9, z === -7.5 ? -2.72 : undefined); });
    for (const [k, x] of [AISLES[1], AISLES[4]].entries()) { buttress(x, HALL.z1, 0, 1, k + 20); buttress(x, HALL.z0, 0, -1, k + 30); }
    SHAFTS.forEach(([x, z], k) => {
      const w = (n) => (scatter(k * 3 + n) - 0.5) * 0.05;
      put(limb, grown([[x, D - 0.06, z], [x + w(1), D + 0.7, z + w(2)], [x + w(3), D + 1.5, z + w(4)], [x + w(3) * 0.4, HALL.spring + 0.05, z + w(4) * 0.4], [x, HALL.spring + 0.62, z]], (u) => 0.158 + 0.15 * Math.max(0, 1 - u * 4.6) ** 2 + 0.04 * Math.exp(-(((u - 0.76) / 0.13) ** 2)) - 0.11 * Math.max(0, (u - 0.8) / 0.2), { segs: 20, sides: 20, seed: k * 1.7, roughen: 1.15 }));
      dusk.put(x, z, 1.5, 1.5);
      // It branches where it meets the vault, and runs out over the webs.
      const [ax, az] = [x < 0 ? (x < -4 ? 1.3 : 1.4) : (x < 1 ? 1.3 : 1.25), 1.5];
      for (let b = 0; b < 4; b += 1) {
        const [dx, dz] = [[1, 0.42], [-0.42, 1], [-1, -0.42], [0.42, -1]][b].map((q, i) => q * (scatter(k * 5 + b) * 0.14 + 0.93) * (i && k % 2 ? -1 : 1));
        const at = (q) => [x + dx * ax * q, HALL.spring + RISE * ARC(1 - q * Math.max(Math.abs(dx), Math.abs(dz))) - 0.03, z + dz * az * q];
        if (x === AISLES[1] && z === BAYS[1] && dx > 0) continue;             // the stair comes down there
        put(limb, grown([[x + dx * 0.03, HALL.spring - 0.32, z + dz * 0.03], [x + dx * 0.13, HALL.spring + 0.12, z + dz * 0.13], at(0.12), at(0.24), at(0.4), at(0.56)], (v) => 0.075 - 0.058 * v, { segs: 9, sides: 6, seed: k + b * 3.1 }));
      }
      if (k % 3 === 1) {                                                      // a band with hooks, and the bag of pegs
        put(brass, lathe([[0.19, 0], [0.206, 0.006], [0.206, 0.05], [0.19, 0.056]], 30), [x + w(3) * 0.9, D + 1.72, z + w(4) * 0.9]);
        for (let q = 0; q < 5; q += 1) { const a = (q / 5) * TAU + k; put(brass, sweep([[Math.sin(a) * 0.2, 0.02, Math.cos(a) * 0.2], [Math.sin(a) * 0.235, -0.01, Math.cos(a) * 0.235], [Math.sin(a) * 0.245, 0.035, Math.cos(a) * 0.245]], 0.007, { bend: 0.02 }), [x + w(3) * 0.9, D + 1.72, z + w(4) * 0.9]); }
      }
    });
    for (const z of [-6, -9, -12]) for (const s of [-1, 1]) inset(s < 0 ? HALL.x0 + 0.004 : HALL.x1 - 0.004, -1.5, z, [-s, 0, 0], 0.9);
    for (const x of [-5.75, -3.2, 2.2, 4.75]) inset(x, -1.5, HALL.z1 + 0.004, [0, 0, 1], 0.9);
    pile.seenFrom(EYES);
    // The landing and the gallery off it: tiled above, on iron and brick, a bronze edge to them.
    const slab = (x0, x1, z0, z1) => {
      const [w, d, x, z] = [x1 - x0, z0 - z1, (x0 + x1) / 2, (z0 + z1) / 2];
      pile.put(mosaic, panel(w, d).rotateX(-Math.PI / 2), [x, FLOOR_UP, z]);
      pile.put(brick, panel(w, d).rotateX(Math.PI / 2), [x, -0.2, z]);
      return [w, d, x, z];
    };
    slab(LANDING.x0, LANDING.x1, WELL.z0, LANDING.edge);
    slab(GALLERY.x0, WELL.x1, LANDING.edge, GALLERY.z1);
    const lip = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); const turn = Math.atan2(-(z1 - z0), x1 - x0); put(cast, block(l, 0.24, 0.05, 0.012), [(x0 + x1) / 2, -0.1, (z0 + z1) / 2], [0, turn, 0]); put(brass, sweep([[x0, 0.012, z0], [x1, 0.012, z1]], 0.022)); };
    lip(LANDING.x0, LANDING.edge, GALLERY.x0, LANDING.edge);
    lip(GALLERY.x0, LANDING.edge, GALLERY.x0, GALLERY.z1);
    lip(LANDING.x0, WELL.z0, LANDING.x0, LANDING.edge);
    for (const x of [0.2, 1.0, 1.85, 2.7]) put(iron, block(0.07, 0.12, 1.5, 0.01), [x, -0.25, -1.25]);
    for (const z of [-2.7, -3.5, -4.3]) put(iron, block(1.6, 0.12, 0.07, 0.01), [2.7, -0.25, z]);
    // Coral grown from the wall holds the landing up.
    for (const [k, x] of [-0.7, 0.9, 1.95].entries()) put(limb, grown([[x, -1.7, WELL.z0 + 0.05], [x + 0.03, -1.35, -0.62], [x, -0.75, -0.95], [x + 0.05, -0.38, -1.5], [x, -0.24, -1.9]], (u) => 0.13 - 0.07 * u, { segs: 6, sides: 6, seed: k + 5 }));
  }

  // The soft dark on a wall behind what stands or hangs before it: its middle, its size, its turn.
  const gloom = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  gloom.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, w * 0.06, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(14,9,5,0.52)');
    g.addColorStop(0.5, 'rgba(14,9,5,0.25)');
    g.addColorStop(1, 'rgba(14,9,5,0)');
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  function glooms() {
    const [w, r, l, d, hl, hr, hb] = [WELL.z1 + 0.012, WELL.x1 - 0.03, WELL.x0 + 0.03, WELL.z0 - 0.02, HALL.x0 + 0.012, HALL.x1 - 0.012, HALL.z1 + 0.012];
    for (const [x, y, z, a, b, turn] of [
      [-0.6, 0.2, w, 9.5, 0.9, 0], [-0.6, 0.42, w, 6, 1.1, 0], [-3.7, 2.9, w, 2.4, 2.6, 0], [2.7, 2.9, w, 2.4, 2.6, 0], [3.2, 2.5, w, 0.9, 6, 0], [-4.2, 0, w, 1.0, 3, 0],
      [r, 1.3, -4.1, 1.3, 1.6, -1], [r, 3.4, -4.2, 1.2, 3.4, -1], [l, 2.6, -3.7, 1.8, 2.6, 1],
      [1.5, 1.1, d, 2.0, 2.7, 2], [0, 2.4, d, 2.3, 0.9, 2], [0.95, 2.0, d, 0.5, 0.7, 2],
      [hl, -1.93, -5.4, 11, 0.9, 1], [hl, -3.7, -5.4, 11, 1.2, 1], [hr, -3.9, -3.1, 6, 1.6, -1], [hr, -3.35, -3.2, 5.4, 0.5, -1], [hr, -4.4, -7.2, 2.6, 1.8, -1], [hr, -3.2, -7.2, 2.5, 0.8, -1], [hr, -2.9, -7.2, 2.5, 0.6, -1],
      [hr, -3.4, -9.15, 2.3, 2.0, -1], [hr, -2.7, -3.05, 2.7, 1.5, -1], [-3.1, -3.25, hb, 2.1, 2.3, 0], [2.55, -3.35, hb, 2.0, 1.2, 0], [l, 1.35, -3.45, 2.1, 1.7, 1], [hl, -2.6, -5.8, 9.5, 1.3, 1],
      [-0.5, -3.4, hb, 5.2, 4.2, 0], [-5.78, -3.9, hb, 2.7, 3.2, 0], [3.6, -4.4, hb, 5, 2.0, 0], [-0.4, -3.9, HALL.z0 - 0.012, 2.6, 3.2, 2],
    ]) pile.put(gloom, new THREE.PlaneGeometry(a, b), [x, y, z], [0, (turn * Math.PI) / 2, 0]);
  }

  // The vaults' webs as one smooth-sided mesh, facing down whichever way each was laid.
  function vaulted(webs) {
    for (const made of webs) {
      const n = made.attributes.normal;
      if (n.getY(Math.floor(n.count / 4)) > 0) {
        for (let i = 0; i < made.index.array.length; i += 3) [made.index.array[i], made.index.array[i + 1]] = [made.index.array[i + 1], made.index.array[i]];
        for (let i = 0; i < n.array.length; i += 1) n.array[i] = -n.array[i];
      }
      put(tile, made);
    }
  }

  // A length of coral through points: r(u) thick, knotted and fluted, its skin a tile to the metre.
  function grown(points, r, { segs = 12, sides = 8, seed = 1, roughen = 1, half = false } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
    const long = curve.getLength();
    const c = Array.from({ length: segs + 1 }, (_, i) => curve.getPointAt(i / segs));
    let side = null;
    const frames = c.map((p, i) => {
      const along = c[Math.min(segs, i + 1)].clone().sub(c[Math.max(0, i - 1)]).normalize();
      side = (side ?? (Math.abs(along.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))).clone().addScaledVector(along, -(side ?? (Math.abs(along.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))).dot(along)).normalize();
      return [p, side, along.clone().cross(side)];
    });
    const girth = Math.max(1, Math.round((TAU * r(0.5)) / 0.25));
    return surface(sides, segs, (u, v) => {
      const [p, a, b] = frames[Math.round(v * segs)];
      const t = half ? Math.PI * (0.42 + 1.16 * u) : u * TAU;                 // half of it only where the rest is sunk in the vault
      const thick = r(v) * (1 + roughen * (0.07 * Math.sin(v * long * 9 + seed) + 0.05 * Math.sin(v * long * 21 + seed * 2)))
        * (1 + roughen * (0.1 * Math.sin(t * 5 + v * long * 3 + seed) + 0.07 * Math.sin(t * 3 - v * long * 5) + 0.04 * Math.sin(t * 8 + v * long * 11)));
      const q = p.clone().addScaledVector(a, Math.cos(t) * thick).addScaledVector(b, Math.sin(t) * thick);
      return [q.x, q.y, q.z];
    }, { uv: (u, v) => [u * girth * 2, (v * long) / 0.125 + seed], closed: !half });
  }

  ///////////////
  // The rose window
  ///////////////

  let dawn;                                                                    // the view from it, whose suns go round
  function rose() {
    const round = (line) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), plain ? 32 : 44).rotateX(Math.PI / 2);
    const c = [ROSE.x, ROSE.y, WELL.z1];
    const ring = round([[ROSE.r + 0.33, 0.0], [ROSE.r + 0.26, 0.09], [ROSE.r + 0.14, 0.14], [ROSE.r + 0.04, 0.1], [ROSE.r, 0.02], [ROSE.r, -0.14]]);
    for (let i = 0; i < ring.attributes.uv.count; i += 1) {
      const a = ring.attributes.uv.getX(i) * TAU;
      ring.attributes.uv.setXY(i, a * ROSE.r * 8, ring.attributes.uv.getY(i) * 4);
      const p = ring.attributes.position;
      const lump = 0.03 * Math.sin(a * 9) * Math.sin(a * 5 + 1) + 0.016 * Math.sin(a * 23);
      if (p.getZ(i) > 0.02) p.setXYZ(i, p.getX(i) * (1 + lump * 0.4), p.getY(i) * (1 + lump * 0.4), p.getZ(i) * (1 + lump * 9));
    }
    put(limb, ring, c);
    put(brass, round([[ROSE.r - 0.05, -0.12], [ROSE.r - 0.05, -0.03], [ROSE.r - 0.02, -0.005], [ROSE.r + 0.01, -0.01]]), c);
    for (const [x, y, r, w] of RINGS) put(bronze, new THREE.LatheGeometry([[r + w, -0.05], [r + w * 0.55, 0.055], [r - w * 0.55, 0.055], [r - w, -0.05]].map(([q, h]) => new THREE.Vector2(q, h)), Math.round(20 + r * 17)).rotateX(Math.PI / 2), [c[0] + x, c[1] + y, c[2] - 0.05]);
    for (const [x0, y0, x1, y1] of BARS) put(bronze, block(Math.hypot(x1 - x0, y1 - y0), 0.05, 0.09, 0.011), [c[0] + (x0 + x1) / 2, c[1] + (y0 + y1) / 2, c[2] - 0.055], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
    for (const [x, y, r, color] of PANES) {
      const pane = basic(color, { opacity: 0.74, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 28), pane);
      mesh.position.set(c[0] + x, c[1] + y, c[2] - 0.06);
      room.add(mesh);
    }
    dawn = morningView({ beyond: 9, size: [15.5, 11.6], at: [1.1, -0.35] });
    const view = dawn.mesh;
    view.geometry = new THREE.CircleGeometry(ROSE.r + 0.02, 48);
    view.position.set(c[0], c[1], c[2] - 0.12);
    view.material.uniforms.tint.value.multiplyScalar(1.12);
    room.add(view);
  }

  ///////////////
  // The stair, and the rails
  ///////////////

  function stair() {
    const { go, up, first, second, x0, x1, z0, z1, turn } = TREADS;
    const deepEnd = z1 - second * go;
    const step = (w) => block(go + 0.016, 0.04, w);
    const across = z0 - z1;
    for (let k = 0; k < first; k += 1) {
      const [x, y] = [LANDING.x0 - (k + 0.5) * go, -(k + 0.5) * up];
      put(tread, step(across), [x, y - 0.02, (z0 + z1) / 2], [0, Math.PI, 0]);
      put(brass, sweep([[x + go / 2 + 0.014, y - 0.006, z0], [x + go / 2 + 0.014, y - 0.006, z1]], 0.009, { sides: 4 }));
    }
    for (let k = 0; k < second; k += 1) {
      const [z, y] = [z1 - (k + 0.5) * go, turn - (k + 0.5) * up];
      put(tread, step(x1 - x0), [(x0 + x1) / 2, y - 0.02, z], [0, -Math.PI / 2, 0]);
      put(brass, sweep([[x0, y - 0.006, z + go / 2 + 0.014], [x1, y - 0.006, z + go / 2 + 0.014]], 0.009, { sides: 4 }));
    }
    // The corner landing, in the same iron.
    const corner = [(WELL.x0 + 0.06 + x1) / 2, (z0 + z1) / 2, x1 - WELL.x0 - 0.06, across];
    pile.put(tread, panel(corner[2], corner[3]).rotateX(-Math.PI / 2), [corner[0], turn, corner[1]]);
    pile.put(iron, panel(corner[2], corner[3]).rotateX(Math.PI / 2), [corner[0], turn - 0.12, corner[1]]);
    for (const [w, x, z, a] of [[corner[2], corner[0], z1, 0], [corner[3], WELL.x0 + 0.07, corner[1], 1]]) put(cast, block(w, 0.16, 0.04, 0.01), [x, turn - 0.07, z], [0, (a * Math.PI) / 2, 0]);
    // Its strings, pierced with rings as old iron stairs are.
    const string = (run, fall) => outline([[0, 0.05], [run, 0.05 - fall], [run, -0.21 - fall], [run - 0.1, -0.21 - fall], [0, -0.21]]);
    const runA = first * go;
    const runB = second * go;
    for (const z of [z0 + 0.02, z1 - 0.02]) put(cast, cut(string(runA, first * up), 0.035, 0.008), [LANDING.x0, 0, z], [0, Math.PI, 0]);
    for (const x of [x0 - 0.02, x1 + 0.02]) {
      put(cast, cut(string(runB, second * up), 0.035, 0.008), [x, turn, z1], [0, Math.PI / 2, 0]);
    }
    // The posts that carry it.
    for (const [x, z, y] of [[x1, z1, turn], [x1, z1 - runB * 0.5, turn - second * up * 0.5], [x0, z1 - runB * 0.5, turn - second * up * 0.5]]) {
      put(cast, lathe([[0.1, 0], [0.1, 0.05], [0.055, 0.1], [0.045, 0.2], [0.04, y - D - 0.35], [0.08, y - D - 0.2]], 9), [x, D, z]);
      dusk.put(x, z, 0.6, 0.6);
    }
    for (const x of [x0, x1]) dusk.put(x, deepEnd + 0.5, 0.5, 1.6);
    dusk.put((x0 + x1) / 2, deepEnd + 0.9, 1.9, 2.2);
  }

  // Rails: slim bars, a turned knop on each along the landing, rings between the heads of them, and a
  // handrail of brass polished by hands.
  function rails() {
    const { go, up, first, second, x0, x1, z0, z1, turn } = TREADS;
    const post = (x, y, z, tall = 1.06, sides = 8) => {
      put(cast, lathe([[0.05, 0], [0.028, 0.08], [0.024, tall * 0.42], [0.036, tall * 0.48], [0.024, tall * 0.56], [0.03, tall * 0.92]], 7), [x, y, z]);
      put(brass, lathe([[0.034, tall * 0.92], [0.044, tall * 0.94], [0.022, tall * 0.965], [0.05, tall * 1.02], [0.05, tall * 1.045], [0.036, tall * 1.08], [0.001, tall * 1.095]], sides), [x, y, z]);
    };
    const run = (a, b, { knop = false, every = 0.125, rings = knop } = {}) => {
      const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const flat = Math.hypot(dx, dz);
      const n = Math.round(flat / every);
      const at = (u, h) => [a[0] + dx * u, a[1] + dy * u + h, a[2] + dz * u];
      put(brass, sweep([at(0, 0.98), at(1, 0.98)], 0.026, { sides: 10, wide: 1.25 }));
      put(cast, sweep([at(0, 0.945), at(1, 0.945)], 0.014));
      put(cast, sweep([at(0, 0.1), at(1, 0.1)], 0.014));
      if (rings) put(cast, sweep([at(0, 0.8), at(1, 0.8)], 0.01));
      for (let k = 1; k < n; k += 1) {
        const u = k / n;
        put(cast, new THREE.CylinderGeometry(0.0095, 0.0095, rings ? 0.7 : 0.845, 3, 1, true), at(u, rings ? 0.45 : 0.5225));
        if (knop && k % 2) put(brass, new THREE.OctahedronGeometry(0.026, 0).scale(1, 1.4, 1), at(u, 0.45));
      }
      if (rings) { const m = Math.round(flat / 0.34); for (let k = 0; k < m; k += 1) put(cast, new THREE.TorusGeometry(0.066, 0.009, 3, 14), at((k + 0.5) / m, 0.872), [0, Math.atan2(-dz, dx), 0]); }
    };
    const e = LANDING.edge + 0.05;
    const g = GALLERY.x0 + 0.05;
    run([LANDING.x0 + 0.05, 0, e], [g, 0, e], { knop: true });
    run([g, 0, e], [g, 0, GALLERY.z1 + 0.05], { knop: true });
    for (const [x, z] of [[LANDING.x0 + 0.05, e], [0.45, e], [g, e], [g, -3.3]]) post(x, 0, z, 1.06, 15);
    run([LANDING.x0 + 0.05, 0.02, z1 + 0.03], [x1 + 0.05, turn + 0.08, z1 + 0.03]);
    post(x1 + 0.05, turn, z1 + 0.03);
    run([WELL.x0 + 0.1, turn, WELL.z0 - 0.56], [WELL.x0 + 0.1, turn, z1]);
    post(WELL.x0 + 0.1, turn, z1 + 0.03);
    for (const x of [x0 + 0.03, x1 - 0.03]) { run([x, turn - 0.04, z1 - 0.06], [x, D + 0.1, z1 - second * go + 0.05]); post(x, D, z1 - second * go + 0.02, 1.1); }
  }

  ///////////////
  // The coppers
  ///////////////

  function rivets(s, material, y, r, n, size = 0.014, from = 0, to = 1) {
    for (let k = 0; k < n; k += 1) { const a = (from + ((to - from) * k) / n) * TAU; s(material, new THREE.ConeGeometry(size, size * 0.8, 5, 1, true).rotateX(Math.PI / 2), [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]); }
  }
  // A fire's mouth in a brick face, facing +z: an iron frame, its door swung back, bars, and the fire.
  function hearth(s, x, y, z, w, turn = 0) {
    const arch = (r, low, high) => { const m = new THREE.Shape(); m.moveTo(-r, low).lineTo(r, low).lineTo(r, high - r * 0.55); for (let i = 1; i < 6; i += 1) { const a = (i / 6) * Math.PI; m.lineTo(Math.cos(a) * r, high - r * 0.55 + Math.sin(a) * r * 0.55); } m.lineTo(-r, high - r * 0.55); return m.closePath(); };
    const at = standing(s, [x, y, z], turn);
    const frame = arch(w * 0.64, -0.04, w * 1.02);
    frame.holes.push(arch(w * 0.46, 0.02, w * 0.84));
    at(iron, cut(frame, 0.06, 0.012), [0, 0, 0.02]);
    at(ember, new THREE.PlaneGeometry(w * 0.96, w * 0.86), [0, w * 0.43, -0.02]);
    for (let k = -1.5; k <= 1.5; k += 1) at(iron, sweep([[k * w * 0.2, 0.02, 0.012], [k * w * 0.2, w * 0.8, 0.012]], 0.009));
    at(iron, block(w * 1.5, 0.035, 0.2, 0.01), [0, -0.06, 0.08]);
    const door = arch(w * 0.5, 0, w * 0.88);
    at(iron, cut(door, 0.03, 0.01), [w * 0.62 + 0.1, 0, w * 0.4], [0, -1.25, 0]);
    at(brass, new THREE.OctahedronGeometry(0.022, 0), [w * 0.746 + 0.057, w * 0.42, w * 0.78 + 0.014]);
  }
  function dial(s, x, y, z, turn, r = 0.085) {
    const at = standing(s, [x, y, z], turn);
    at(brass, facing([[r, -0.05], [r * 1.12, 0.01], [r * 0.94, 0.034]], 14));
    at(printed, face(r * 0.96, 6, 14), [0, 0, 0.028]);
    at(iron, cut(outline([[-0.005, -0.016], [0.005, -0.016], [0.0015, r * 0.76], [-0.0015, r * 0.76]]), 0.004, 0), [0, 0, 0.034], [0, 0, -0.7]);
  }
  function face(r, k, sides) {
    const made = new THREE.CircleGeometry(r, sides);
    const uv = made.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(uv.getX(i), 1 - uv.getY(i)));
    return made;
  }
  function wheel(s, x, y, z, turn, r = 0.09, tilt = 0) {
    const at = standing(s, [x, y, z], turn, tilt);
    at(brass, facing([[0.026, -0.06], [0.026, 0.01], [0.012, 0.06]], 6));
    at(cast, new THREE.TorusGeometry(r, 0.012, 3, 12), [0, 0, 0.055]);
    for (let k = 0; k < 2; k += 1) at(cast, sweep([[-r, 0, 0.055], [r, 0, 0.055]], 0.007, { sides: 3 }), [0, 0, 0], [0, 0, (k / 2) * Math.PI]);
  }

  // The great copper, under the well: a riveted belly in a brick drum over its fire, a dome, and a long
  // neck that rises past the landing and leans away to the main below the window.
  function greatCopper() {
    const s = standing(pile, [COPPER.x, D, COPPER.z]);
    const drum = lathe([[COPPER.r, 0], [COPPER.r, 0.98]], 40);
    for (let i = 0; i < drum.attributes.uv.count; i += 1) drum.attributes.uv.setXY(i, drum.attributes.uv.getX(i) * TAU * COPPER.r, drum.attributes.position.getY(i));
    s(brick, drum);
    s(stone, lathe([[COPPER.r + 0.1, 0], [COPPER.r + 0.1, 0.07], [COPPER.r, 0.12]], 40));
    s(stone, lathe([[COPPER.r, 0.94], [COPPER.r + 0.06, 0.96], [COPPER.r + 0.07, 1.04], [COPPER.r + 0.02, 1.08], [0.86, 1.1]], 40));
    s(iron, lathe([[COPPER.r + 0.012, 0.5], [COPPER.r + 0.012, 0.57]], 40));
    const belly = [[0.86, 1.06], [0.93, 1.3], [0.98, 1.7], [0.98, 2.05], [0.94, 2.4], [0.88, 2.58], [0.93, 2.61], [0.93, 2.67], [0.86, 2.7], [0.78, 2.86], [0.62, 3.06], [0.44, 3.22], [0.31, 3.4], [0.255, 3.65]];
    const skinned = lathe(belly, 40);
    s(copper, skinned);
    for (const [y, r, h] of [[1.2, 0.915, 0.07], [2.52, 0.915, 0.05]]) s(brass, lathe([[r - 0.01, y - h / 2], [r + 0.02, y - h / 2 + 0.008], [r + 0.02, y + h / 2 - 0.008], [r - 0.012, y + h / 2]], 40));
    if (!plain) { rivets(s, brass, 1.2, 0.937, 28); rivets(s, brass, 2.64, 0.93, 28, 0.02); }
    s(copper, lathe([[0.99, 1.74], [0.99, 1.82]], 40));
    for (let k = 0; k < 6; k += 1) {                                         // its plates lap one another
      const a = (k / 6) * TAU + 0.2;
      s(copper, sweep([1.24, 1.5, 1.8, 2.1, 2.4, 2.5].map((y) => { const r = y < 1.7 ? 0.93 + ((y - 1.3) / 0.4) * 0.05 : y < 2.05 ? 0.982 : 0.98 - ((y - 2.05) / 0.35) * 0.042; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), 0.011, { sides: 5 }));
    }
    // The neck, flanged where its lengths join.
    const neck = [[0, 3.6, 0], [0, 4.75, 0], [0.12, 5.42, -0.28], [0.75, 5.62, -1.05], [1.35, 5.36, -1.45]];
    const curve = new THREE.CatmullRomCurve3(neck.map((p) => V(...p)));
    const thick = (u) => 0.255 - 0.1 * Math.min(1, u * 1.15);
    const line = Array.from({ length: 13 }, (_, i) => curve.getPointAt(i / 12).toArray());
    s(copper, sweep(line, thick, { sides: 14 }));
    for (const u of [0.02, 0.3, 0.62, 0.985]) {
      const p = curve.getPointAt(u);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), curve.getTangentAt(u));
      const e = new THREE.Euler().setFromQuaternion(q);
      const r = thick(u);
      s(brass, lathe([[r, -0.045], [r + 0.05, -0.038], [r + 0.05, 0.038], [r, 0.045]], 16), p.toArray(), [e.x, e.y, e.z]);
    }
    // Its fire looks down the hall; a gauge, a sight glass and a tap beside the fire.
    hearth(s, 0, 0.2, -COPPER.r - 0.02, 0.5, Math.PI);
    dial(s, 0.42, 2.05, -0.92, Math.PI - 0.43, 0.13);
    s(glass, sweep([[-0.44, 1.45, -0.93], [-0.44, 2.3, -0.93]], 0.02));
    for (const y of [1.42, 2.33]) s(brass, sweep([[-0.4, y, -0.84], [-0.44, y, -0.95]], 0.026));
    s(brass, sweep([[0.18, 1.36, -0.9], [0.2, 1.36, -1.12], [0.2, 1.24, -1.17]], 0.034, { bend: 0.06, sides: 12 }));
    wheel(s, 0.2, 1.42, -1.06, Math.PI, 0.06, -Math.PI / 2);
    // The safety valve on its shoulder: a lever and a weight.
    s(brass, lathe([[0.05, 0], [0.05, 0.04], [0.032, 0.06], [0.032, 0.16], [0.052, 0.18], [0.04, 0.22], [0.001, 0.23]], 18), [-0.46, 2.98, 0.42]);
    s(iron, sweep([[-0.54, 3.21, 0.5], [-0.2, 3.2, 0.14]], 0.011));
    s(iron, new THREE.SphereGeometry(0.052, 9, 6), [-0.24, 3.13, 0.18]);
    dusk.put(COPPER.x, COPPER.z, 3.4, 3.4);
    // Behind it, against the wall under the landing, the valves that fill it.
    const m = standing(pile, [COPPER.x, D, WELL.z0], Math.PI);
    m(wood, block(0.62, 0.42, 0.4, 0.012), [-0.12, 0.21, 0.24]);
    m(wood, block(0.46, 0.34, 0.34, 0.012), [-0.2, 0.59, 0.24], [0, 0.2, 0]);
    for (const [y, w, d] of [[0.21, 0.625, 0.203], [0.59, 0.465, 0.173]]) m(printed, new THREE.PlaneGeometry(0.24, 0.24), [y > 0.4 ? -0.16 : -0.12, y, 0.24 + d], [0, y > 0.4 ? 0.2 : 0, 0]);
    flanged([[0.42, 0.02, 0.12], [0.42, 2.6, 0.12]], 0.05, m);
    wheel(m, 0.42, 1.2, 0.2, 0, 0.1);
    flanged([[0.42, 0.6, 0.14], [0.42, 0.6, 1.4]], 0.045, m);
  }

  // A pipe along points, its corners bent, with a flange and its bolts at each end and every so often.
  function flanged(points, r, s = put, { every = 2.2, material = pipe } = {}) {
    s(material, sweep(points, r, { sides: r > 0.1 ? 14 : 8, bend: r * 2.6, steps: 3 }));
    for (let k = 0; k + 1 < points.length; k += 1) {
      const [a, b] = [V(...points[k]), V(...points[k + 1])];
      const long = a.distanceTo(b);
      if (long < r * 7) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
      const e = new THREE.Euler().setFromQuaternion(q);
      const n = Math.max(1, Math.round((long - r * 6) / every));
      for (let i = 0; i <= n; i += 1) {
        const p = a.clone().lerp(b, (r * 3.4) / long + (1 - (r * 6.8) / long) * (i / n));
        s(brass, lathe(r > 0.1 ? [[r, -0.022 - r * 0.2], [r * 1.4, -0.014 - r * 0.2], [r * 1.4, 0.014 + r * 0.2], [r, 0.022 + r * 0.2]] : [[r, -0.03 - r * 0.2], [r * 1.6, 0], [r, 0.03 + r * 0.2]], r > 0.1 ? 14 : r > 0.05 ? 8 : 6), p.toArray(), [e.x, e.y, e.z]);
      }
    }
  }

  // The range down the left of the hall: five coppers sunk in one long bench of brick, each over its fire.
  const RANGE = { x: HALL.x0, front: HALL.x0 + 1.18, z0: -1.15, z1: -10.25, top: 0.92 };
  function range() {
    const long = RANGE.z0 - RANGE.z1;
    const mid = (RANGE.z0 + RANGE.z1) / 2;
    const s = standing(pile, [0, D, 0]);
    s(brick, panel(long, RANGE.top - 0.06).translate(0, (RANGE.top - 0.06) / 2, 0), [RANGE.front, 0, mid], [0, Math.PI / 2, 0]);
    for (const [z, turn] of [[RANGE.z0, 0], [RANGE.z1, Math.PI]]) s(brick, panel(1.18, RANGE.top - 0.06), [RANGE.x + 0.59, (RANGE.top - 0.06) / 2, z], [0, turn, 0]);
    const top = new THREE.Shape();
    top.moveTo(-long / 2, -0.63).lineTo(long / 2, -0.63).lineTo(long / 2, 0.6).lineTo(-long / 2, 0.6).closePath();
    const wells = [0, 1, 2, 3, 4].map((k) => RANGE.z0 - 0.95 - k * 1.8);
    for (const z of wells) top.holes.push(new THREE.Path().absarc(mid - z, -0.02, 0.47, 0, TAU, true));
    s(stone, new THREE.ShapeGeometry(top, 20).rotateX(-Math.PI / 2), [RANGE.x + 0.6, RANGE.top, mid], [0, Math.PI / 2, 0]);
    s(stone, block(long + 0.06, 0.075, 0.05, 0.02), [RANGE.front + 0.05, RANGE.top - 0.037, mid], [0, Math.PI / 2, 0]);
    wells.forEach((z, k) => {
      const at = [RANGE.x + 0.62, 0, z];
      const c = standing(pile, [at[0], D, at[2]], Math.PI / 2 + (scatter(k) - 0.5) * 0.4);
      const shut = k === 1 || k === 4;
      c(copper, lathe([[0.47, 0.9], [0.515, 1.0], [0.515, 1.1], [0.565, 1.135], [0.52, 1.16], [0.485, 1.03]], 24));
      if (shut) {
        c(copper, lathe([[0.545, 1.15], [0.55, 1.2], [0.5, 1.24], [0.4, 1.33], [0.24, 1.42], [0.001, 1.47]], 26));
        if (!plain) rivets(c, brass, 1.05, 0.52, 18, 0.014);
        c(wood, sweep([[-0.14, 1.46, 0.02], [-0.12, 1.58, 0.02], [0.12, 1.58, 0.02], [0.14, 1.46, 0.02]], 0.022));
      } else {
        const r = 0.487;
        c(water, new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), [0, 1.06, 0]);
        c(froth, new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), [0, 1.072, 0], [0, k * 1.3, 0]);
        c(froth, new THREE.CircleGeometry(r * 0.72, 18).rotateX(-Math.PI / 2), [0.06, 1.082, -0.04], [0, k * 2.1 + 1, 0]);
        const shown = ['ticking', 'white', 'rose', 'gingham', 'indigo'][k];
        c(linen, wad(0.17, k * 3 + 1, shown, 11), [0.12, 1.06, 0.1], [0.2, k, 0.1], [1.3, 0.55, 1]);
        c(wood, sweep([[0.1, 1.02, -0.2], [-0.32, 1.88, 0.16]], (u) => 0.021 + 0.004 * Math.sin(u * 9), { sides: 10 }));   // the stick left standing in it
      }
      const h = standing(pile, [RANGE.front, D, z], Math.PI / 2);
      hearth(h, 0, 0.14, 0.012, 0.34);
      dusk.put(RANGE.front + 0.2, z, 1.0, 1.1);
      if (k < 4) h(iron, block(0.05, 0.6, 0.03, 0.008), [0.9, 0.42, 0.02]);
      // Its own flue, back into the main.
      flanged([[RANGE.x + 0.3, D + 0.9, z + 0.78], [RANGE.x + 0.3, -1.93, z + 0.78]], 0.055, put, { every: 2 });
    });
    // The main the flues run to, along under the vaults' feet, and the shelf of tools below it.
    flanged([[RANGE.x + 0.3, -1.93, -0.55], [RANGE.x + 0.3, -1.93, RANGE.z1 - 0.3], [RANGE.x + 0.3, D + 0.02, RANGE.z1 - 0.3]], 0.15, put, { every: 3, material: copper });
    for (let k = 0; k < 2; k += 1) wheel(put, RANGE.x + 0.36, -2.95, -2.15 - k * 3.6 + 0.8, Math.PI / 2, 0.085);
    dusk.put(RANGE.front - 0.1, mid, 1.3, long + 0.7);
    // Coal, tipped in the corner by the wall, and a scuttle and shovel at it.
    s(iron, new THREE.IcosahedronGeometry(0.44, 1).scale(1, 0.44, 0.6), [-6.52, 0, -0.86]);
    for (let k = 0; k < 14; k += 1) { const [a, r] = [scatter(k) * TAU, 0.44 * Math.sqrt(scatter(k + 50))]; s(iron, new THREE.OctahedronGeometry(0.06 + 0.04 * scatter(k + 9), 0), [-6.52 + Math.cos(a) * r, 0.02 + 0.2 * Math.sqrt(1 - (r / 0.47) ** 2), -0.86 + Math.sin(a) * r * 0.6], [k, k * 2, k * 3]); }
    dusk.put(-6.5, -0.86, 1.5, 1.0);
  }

  // Wet washing in a wad, all ridges.
  function wad(r, seed, name = 'white', sides = 9) {
    const map = cloth(name);
    const made = surface(sides, Math.round(sides * 0.55), (u, v) => {
      const [a, b] = [u * TAU, v * Math.PI];
      const crease = (x) => 1 - Math.abs(Math.sin(x)) ** 0.6;                   // sharp valleys between full rolls
      const fold = 0.42 - 0.34 * crease(a * (sides > 12 ? 2.5 : 1.5) + seed + v * 5) - 0.24 * crease(a * (sides > 12 ? 1.5 : 1) - v * 7 + seed * 2) + 0.08 * Math.sin(b * 5 + seed + a);
      const k = r * (0.86 + fold * Math.sin(b) ** 0.8 * (1 - 0.35 * Math.cos(a + seed)));
      const roll = 0.5 * Math.sin(b * 2 + seed);
      return [Math.cos(a + roll) * Math.sin(b) * k, Math.cos(b) * k * (1 + 0.12 * Math.sin(a * 2 + seed)) + 0.1 * r * Math.sin(a * 3 + b * 4 + seed) * Math.sin(b), Math.sin(a + roll) * Math.sin(b) * k];
    }, { uv: (u, v) => map(Math.abs(((u * (sides > 12 ? 3 : 1)) % 1) * 2 - 1) * 0.94, Math.abs(((v * (sides > 12 ? 2 : 0.5)) % 1) * 2 - 1) * 0.94), closed: true });
    return made;
  }

  // The steam main round the well under the window, fed by the great copper's neck.
  function mains() {
    const z = WELL.z1 + 0.2;
    flanged([[WELL.x0 + 0.16, -2.0, z], [WELL.x0 + 0.16, 0.36, z], [2.7, 0.36, z], [WELL.x1 - 0.14, 0.36, z], [WELL.x1 - 0.14, 2.0, z], [WELL.x1 - 0.14, 5.1, z - 0.02]], 0.075, put, { every: 2.8 });
    flanged([[WELL.x0 + 0.34, -2.0, z], [WELL.x0 + 0.34, 0.18, z], [1.7, 0.18, z]], 0.036, put, { every: 4 });
    for (const x of [-3.2, -1.7, 1.3]) wheel(put, x, 0.36, z + 0.1, 0, 0.11);
    dial(put, -2.45, 0.39, z + 0.11, 0, 0.1);
    for (const x of [-3.9, 2.2]) put(iron, sweep([[x, 0.36 + 0.02, WELL.z1], [x, 0.45, z], [x, 0.36, z + 0.09], [x, 0.27, z], [x, 0.3, WELL.z1]], 0.011, { bend: 0.05 }));
    // Down in the hall it runs on along the right wall to the troughs.
    flanged([[HALL.x1 - 0.12, D + 0.04, -5.6], [HALL.x1 - 0.12, D + 1.62, -5.6], [HALL.x1 - 0.12, D + 1.62, -1.0]], 0.045);
    flanged([[HALL.x1 - 0.11, D + 1.44, -5.45], [HALL.x1 - 0.11, D + 1.44, -1.0]], 0.032);
    wheel(put, HALL.x1 - 0.18, D + 0.95, -5.6, -Math.PI / 2, 0.09);
    dial(put, HALL.x1 - 0.17, D + 1.62, -5.1, -Math.PI / 2, 0.08);
  }

  ///////////////
  // Down the right
  ///////////////

  // Two stone troughs, each double, on brick piers, under brass taps, their lips worn hollow.
  function troughs() {
    [-2.0, -4.15].forEach((z, n) => {
      const s = standing(pile, [HALL.x1 - 0.37, D, z], -Math.PI / 2);
      const [w, d, top, low] = [1.86, 0.68, 0.9, 0.46];
      const rim = rounded(w, d, 0.06);
      for (const x of [-1, 1]) {
        const [hw, hd, r, cx] = [0.37, 0.25, 0.08, x * 0.44];
        const hole = new THREE.Path();
        hole.moveTo(cx - hw + r, -hd).lineTo(cx + hw - r, -hd).absarc(cx + hw - r, -hd + r, r, -Math.PI / 2, 0).lineTo(cx + hw, hd - r).absarc(cx + hw - r, hd - r, r, 0, Math.PI / 2);
        hole.lineTo(cx - hw + r, hd).absarc(cx - hw + r, hd - r, r, Math.PI / 2, Math.PI).lineTo(cx - hw, -hd + r).absarc(cx - hw + r, -hd + r, r, Math.PI, Math.PI * 1.5);
        rim.holes.push(hole);
        s(n + x === 1 ? foam : water, n + x === 1 ? surface(10, 7, (u, v) => { const e = Math.min(1, 7 * Math.min(u, 1 - u, v, 1 - v)); return [cx + (u - 0.5) * 0.72, 0.75 + e * (0.04 + 0.05 * Math.abs(Math.sin(u * 8 + 1) * Math.sin(v * 6)) + 0.02 * Math.sin(u * 21) * Math.sin(v * 17)), (0.5 - v) * 0.48]; }) : new THREE.PlaneGeometry(0.72, 0.48).rotateX(-Math.PI / 2), n + x === 1 ? [0, 0, 0] : [cx, 0.74, 0]);
      }
      s(stone, soften(cut(rim, top - low, 0.026, { curve: 1, segs: 1 })), [0, (top + low) / 2, 0], [-Math.PI / 2, 0, 0]);
      s(stone, block(w - 0.06, 0.03, d - 0.06, 0.005), [0, low + 0.02, 0]);
      for (const x of [-0.82, 0, 0.82]) s(brick, block(0.17, low, d - 0.14, 0.008), [x, low / 2, 0]);
      const wall = -0.27;
      for (const x of [-0.44, 0.44]) {
        s(brass, sweep([[x - 0.16, 1.16, wall], [x + 0.16, 1.16, wall]], 0.02, { sides: 7 }));
        s(brass, sweep([[x, 1.16, wall], [x, 1.36, wall + 0.01], [x, 1.42, wall + 0.12], [x, 1.36, wall + 0.24], [x, 1.22, wall + 0.25]], (u) => 0.02 - 0.004 * u, { bend: 0.07, steps: 2, sides: 6 }));
        s(brass, lathe([[0.016, 0], [0.023, 0.004], [0.023, 0.024], [0.015, 0.034]], 7), [x, 1.2, wall + 0.25]);
        for (const e of [-0.16, 0.16]) {
          s(brass, facing([[0.045, -0.1], [0.045, -0.07], [0.022, 0]], 7), [x + e, 1.16, wall]);
          s(brass, lathe([[0.026, -0.024], [0.03, 0.004], [0.014, 0.04], [0.001, 0.075]], 7), [x + e, 1.16, wall]);
          for (const a of [0.4, 0.4 + Math.PI / 2]) s(brass, sweep([[-0.045, 0, 0], [0.045, 0, 0]], 0.008), [x + e, 1.222, wall], [0, a + e * 3, 0]);
        }
      }
      // A washboard leaning, a cloth over the lip, soap.
      const board = standing(pile, [HALL.x1 - 0.42, D + 0.72, z + (n ? 0.5 : -0.35)], -Math.PI / 2, -0.36);
      for (const x of [-0.14, 0.14]) board(wood, block(0.028, 0.62, 0.028, 0.006), [x, 0.24, 0]);
      for (const y of [0.52, 0.04]) board(wood, block(0.28, 0.06, 0.024, 0.006), [0, y, 0]);
      board(steel, surface(1, 24, (u, v) => [(u - 0.5) * 0.26, 0.08 + v * 0.42, 0.008 * Math.cos(Math.round(v * 24) * Math.PI)]));
      s(linen, surface(12, 6, (u, v) => {
        const hangs = Math.max(0, v - 0.36);
        const y = v < 0.36 ? top + 0.014 : top + 0.012 - hangs * 0.8;
        const q = v < 0.34 ? 0.17 + v * 0.52 : 0.362 + hangs * 0.12 * (Math.sin(u * 15 + n) + 0.5 * Math.sin(u * 27));
        return [(n ? -0.36 : 0.32) + (u - 0.5) * (0.42 - 0.12 * hangs), y + 0.005 * Math.sin(u * 15 + n), q];
      }, { uv: cloth(n ? 'ticking' : 'gingham') }));
      s(milk, lathe([[0.05, 0.002], [0.064, 0.02], [0.054, 0.014], [0.001, 0.01]], 16), [0, top, 0.24]);
      s(leaf, block(0.06, 0.036, 0.028, 0.009), [0, top + 0.026, 0.24], [-Math.PI / 2, 0, 0.3]);
      dusk.put(HALL.x1 - 0.36, z, 1.4, 2.4);
      if (n) return;
      // A stick of celery in a glass of water, on the corner of the stone.
      s(glass, lathe([[0.001, 0], [0.034, 0.001], [0.04, 0.13], [0.038, 0.13], [0.032, 0.01], [0.001, 0.01]], 16), [0.86, top, 0.2]);
      for (const [dx, lean] of [[-0.008, -0.12], [0.01, 0.2]]) s(leaf, sweep([[0, 0, 0], [lean * 0.08, 0.12, 0], [lean * 0.24, 0.24, 0.01]], (u) => 0.012 - 0.006 * u), [0.86 + dx, top + 0.01, 0.2]);
      for (let k = 0; k < 7; k += 1) s(leaf, new THREE.CircleGeometry(0.028, 6), [0.86 + (scatter(k) - 0.4) * 0.09, top + 0.24 + scatter(k + 5) * 0.05, 0.2 + (scatter(k + 3) - 0.5) * 0.04], [scatter(k + 7) - 0.5, scatter(k + 2) * 2, k]);
    });
    for (const [z, seed, names, plump] of [[-3.1, 4, ['white', 'rose'], 1.2]]) hamper(4.95, z, 0.24, 0.42, seed, names, plump);
  }

  // A wicker basket at (x, z), r across its floor and h tall, heaped with washing.
  function hamper(x, z, r, h, seed, names, plump = 1) {
    const s = standing(pile, [x, D, z], seed);
    const at = (v) => r * (0.86 + 0.22 * v + 0.05 * Math.sin(v * 3));
    s(wicker, surface(18, 2, (u, v) => { const a = u * TAU; const k = at(v); return [Math.cos(a) * k * 1.16, 0.01 + v * h, Math.sin(a) * k * 0.92]; }, { uv: (u, v) => [u * 5, v * h * 3], closed: true }));
    for (const [v, t] of [[1, 0.024]]) s(wicker, sweep(Array.from({ length: 14 }, (_, k) => { const a = (k / 13) * TAU; return [Math.cos(a) * at(v) * 1.16, 0.01 + v * h, Math.sin(a) * at(v) * 0.92]; }), t, { sides: 4 }));
    for (const side of [-1, 1]) s(wicker, sweep([[side * at(1) * 1.14, h, -0.09], [side * at(1) * 1.2, h + 0.1, -0.05], [side * at(1) * 1.2, h + 0.1, 0.05], [side * at(1) * 1.14, h, 0.09]], 0.015, { sides: 4 }));
    names.concat(names[0]).forEach((name, k) => { const a = k * 2.3 + seed; s(linen, wad(r * 0.62, seed + k * 3, name), [Math.cos(a) * r * 0.4, h - 0.02 + 0.05 * plump * (k % 2), Math.sin(a) * r * 0.3], [0, a, 0.2], [1.2, 0.62 * plump, 1]); });
    s(linen, surface(10, 7, (u, v) => {                                    // and one hung out over the rim
      const far = v < 0.35 ? at(1) * (0.5 + v * 1.55) : at(1) * 1.06 + 0.02;
      const y = v < 0.35 ? h + 0.09 - 0.1 * v : h + 0.04 - (v - 0.35) * (0.42 + 0.06 * Math.sin(u * 3.1));
      const a = (u - 0.5) * (1.05 - 0.4 * v);
      const fold = 0.022 * Math.sin(u * 17 + v * 2) * Math.max(0, v - 0.2);
      return [Math.sin(a) * (far + fold), y, Math.cos(a) * (far + fold)];
    }, { uv: cloth(names[names.length - 1]) }));
    dusk.put(x, z, r * 4.6, r * 4.2);
  }

  // Two washing machines side by side, a cream one with a brass porthole and a sea-green one older still,
  // under a deep beech counter with shelves over it.
  const turningDrums = [];
  const pilot = [basic('#FF9A3C'), basic('#6CF0A0')];
  const pierced = std('#FFFFFF', { rough: 0.3, metal: 0.5, flat: false, side: THREE.DoubleSide });
  pierced.map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#8E8E84';
    pen.fillRect(0, 0, w, h);
    blotch(pen, w, h, 12, 'rgba(30,30,26,0.3)', 20, 70, 5);
    for (let i = 0; i < 10; i += 1) for (let j = 0; j < 10; j += 1) { pen.fillStyle = '#0E1010'; pen.beginPath(); pen.arc((i + (j % 2) * 0.5 + 0.25) * 25.6, (j + 0.5) * 25.6, 6.5, 0, TAU); pen.fill(); }
  });
  pierced.map.wrapS = pierced.map.wrapT = THREE.RepeatWrapping;
  pierced.map.repeat.set(4, 1);
  light(pierced);
  const swill = plainly('#7FB4B0', { rough: 0.05, opacity: 0.5, ...both }, { mirror: 1 });
  swill.depthWrite = false;
  const froth = clad({ rough: 0.35, opacity: 0.8 }, skin(256, 256, suds(true)), null, {});
  froth.depthWrite = false;

  // What turns behind a porthole of radius r whose middle is at `at`, facing `turn`: a pierced drum with
  // its lifters, the load carried up its side and falling back, water and suds.
  function churn(at, turn, r, deep, names, k, own = pierced) {
    const drum = new THREE.Group();
    drum.position.set(...at);
    drum.rotation.y = turn;
    room.add(drum);
    const turning = new THREE.Group();
    drum.add(turning);
    const sides = r > 0.5 ? 40 : 22;
    const inside = seenHeap(turning, [[0, 0, 9]]);
    const add = standing(inside, [0, 0, 0]);
    add(own, new THREE.CylinderGeometry(r, r, deep, sides, 1, true).rotateX(Math.PI / 2), [0, 0, -deep / 2]);
    add(own, new THREE.CircleGeometry(r, sides), [0, 0, -deep]);
    for (let b = 0; b < 3; b += 1) { const a = (b / 3) * TAU; add(steel, cut(outline([[-r * 0.16, 0], [r * 0.16, 0], [r * 0.05, -r * 0.2], [-r * 0.05, -r * 0.2]]), deep * 0.9, r * 0.03), [Math.cos(a) * r * 0.99, Math.sin(a) * r * 0.99, -deep / 2], [0, 0, a - Math.PI / 2]); }
    inside.done();
    const load = names.map((name, i) => {
      const mesh = new THREE.Mesh(wad(r * (0.3 + 0.08 * scatter(i + k)), i * 3 + k * 5, name, r > 0.5 ? 20 : 8), linen);
      drum.add(mesh);
      return mesh;
    });
    const up = 0.36 + 0.06 * (k % 2);
    const y = -r + 2 * r * up;
    const a = Math.asin(y / r);
    const s = new THREE.Shape();
    s.moveTo(Math.cos(a) * r, y);
    for (let i = 1; i < 14; i += 1) s.lineTo(Math.cos(a) * r * (1 - i / 7), y + r * 0.03 * Math.sin(i * 1.7));
    s.lineTo(-Math.cos(a) * r, y).absarc(0, 0, r, Math.PI - a, TAU + a, false);
    const pool = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), swill);
    pool.position.z = -r * 0.12;
    drum.add(pool);
    const scum = new THREE.Mesh(new THREE.CircleGeometry(r * 0.99, sides), froth);
    scum.position.z = -r * 0.04;
    scum.renderOrder = 1;
    drum.add(scum);
    turningDrums.push({ turning, load, pool, scum, k, r, deep });
  }
  function washers() {
    const [w, h, d] = [0.78, 0.88, 0.62];
    [[-6.75, ivory, brass, 0], [-7.6, teal, pipe, 1]].forEach(([z, paint, ring, k]) => {
      const s = standing(pile, [HALL.x1 - d / 2 - 0.03, D, z], -Math.PI / 2);
      const front = rounded(w, h, 0.08);
      front.holes.push(new THREE.Path().absarc(0, -0.07, 0.215, 0, TAU, true));
      s(paint, soften(cut(front, d, 0.026, { curve: 4, segs: 1 })), [0, h / 2 + 0.05, 0]);
      for (const x of [-0.3, 0.3]) s(iron, lathe([[0.036, 0.004], [0.022, 0.02], [0.022, 0.06]], 12), [x, 0, 0.24]);
      const [cy, f] = [h / 2 - 0.02, d / 2];
      s(ring, facing([[0.285, -0.004], [0.278, 0.034], [0.232, 0.058], [0.2, 0.036], [0.198, -0.02]], 24), [0, cy, f]);
      for (let b = 0; b < 10; b += 1) { const a = ((b + 0.5) / 10) * TAU; s(iron, new THREE.ConeGeometry(0.013, 0.011, 5, 1, true).rotateX(Math.PI / 2), [Math.cos(a) * 0.266, cy + Math.sin(a) * 0.266, f + 0.036]); }
      s(ring, block(0.055, 0.16, 0.04, 0.012), [-0.3, cy, f + 0.012]);
      s(ring, sweep([[0.265, cy + 0.03, f + 0.02], [0.32, cy + 0.02, f + 0.06], [0.33, cy - 0.1, f + 0.055]], (u) => 0.016 - 0.004 * u, { bend: 0.03, sides: 10 }));
      const shown = facing(Array.from({ length: 4 }, (_, i) => { const a = (i / 3) * 1.12; return [Math.sin(a) * 0.235, Math.cos(a) * 0.235 - 0.055]; }).reverse(), 20);
      const uv = shown.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + shown.attributes.position.getX(i) / 0.43, 0.5 + shown.attributes.position.getY(i) / 0.43);
      s(glass, shown, [0, cy, f - 0.03]);
      const py = h - 0.055;
      s(k ? pipe : steel, soften(cut(rounded(w - 0.09, 0.12, 0.024), 0.024, 0.007, { curve: 1 })), [0, py, f + 0.006]);
      s(paint, soften(cut(rounded(0.21, 0.08), 0.03, 0.009)), [-0.21, py, f + 0.02]);
      s(brass, sweep([[-0.27, py - 0.006, f + 0.034], [-0.27, py - 0.006, f + 0.06], [-0.15, py - 0.006, f + 0.06], [-0.15, py - 0.006, f + 0.034]], 0.007, { bend: 0.014 }));
      s(brass, facing([[0.054, 0], [0.058, 0.012], [0.052, 0.02]], 28), [0.22, py, f + 0.016]);
      s(printed, face(0.052, k ? 6 : 8, 24), [0.22, py, f + 0.035]);
      s(k ? brass : iron, facing([[0.024, 0], [0.026, 0.018], [0.015, 0.028], [0.001, 0.029]], 16), [0.22, py, f + 0.036]);
      for (const x of [0, 0.06]) s(milk, sweep([[x, py, f + 0.02], [x, py + (x ? 0.02 : -0.02), f + 0.055]], (u) => 0.006 + 0.004 * u));
      s(pilot[k], facing([[0.014, 0], [0.012, 0.008], [0.001, 0.014]], 12), [0.125, py + 0.012, f + 0.018]);
      churn(V(0, cy, f - 0.03).applyMatrix4(s.base).toArray(), -Math.PI / 2, 0.215, 0.34, k ? ['indigo', 'butter', 'rose'] : ['gingham', 'white', 'sage'], k);
      dusk.put(HALL.x1 - 0.36, z, 1.2, 1.15);
    });
    const c = standing(pile, [HALL.x1 - 0.35, D + h + 0.075, -7.17], -Math.PI / 2);
    c(wood, block(1.86, 0.7, 0.05, 0.014), [0, 0.024, 0], [Math.PI / 2, 0, 0]);
    const y = 0.05;
    stack(c, 0.62, y, 0.02, ['white', 'rose', 'sage', 'white'], 0.4, 0.3);
    shoe(c, 0.1, y, 0.12, 0.35);
    shoe(c, 0.24, y, 0.1, 0.12);
    carton(c, -0.62, y, -0.06, 0.16, 0.25, 0.075, 0, 0.16);
    carton(c, -0.42, y, -0.12, 0.15, 0.24, 0.07, 1, -0.2);
    jar(c, -0.2, y, -0.05, 0.075, 0.19, 12);
    // A paper bag of sweets, left open.
    c(printed, bag(0.11, 0.15, 0.07), [-0.32, y, 0.16], [0, 0.4, 0]);
    for (let k = 0; k < 7; k += 1) c([canvasRed, amber, leaf, blue][k % 4], new THREE.OctahedronGeometry(0.015, 0), [-0.32 + (scatter(k) - 0.5) * 0.06, y + 0.135 + 0.014 * scatter(k + 3), 0.16 + (scatter(k + 6) - 0.5) * 0.04], [k, k, 0], [1.4, 0.9, 1]);
    pockets(room, [HALL.x1 - 0.006, D + 1.7, -7.17], -Math.PI / 2, light.uniforms.breath);
  }
  function carton(s, x, y, z, w, h, d, k, turn) {
    const made = new THREE.BoxGeometry(w, h, d);
    const uv = made.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(i >= 16 && i < 20 ? uv.getX(i) : 0.02 + uv.getX(i) * 0.05, 1 - uv.getY(i)));
    s(printed, made, [x, y + h / 2, z], [0, turn, 0]);
  }
  function jar(s, x, y, z, r, h, k, sides = 8) {
    const fill = lathe([[r * 0.88, 0.004], [r * 0.88, h * 0.68], [0.001, h * 0.73]], sides);
    const uv = fill.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...print(k)(uv.getX(i), 1 - uv.getY(i)));
    s(printed, fill, [x, y, z]);
    s(glass, lathe([[r, 0.003], [r, h * 0.82], [r * 0.8, h * 0.94]], sides), [x, y, z]);
    s(brass, lathe([[r * 0.9, h * 0.92], [r * 0.9, h * 1.0], [r * 0.7, h * 1.03], [0.001, h * 1.035]], sides), [x, y, z]);
  }
  function bag(w, h, d) {
    return surface(12, 4, (u, v) => { const a = u * TAU; const sq = (c) => Math.sign(c) * Math.abs(c) ** 0.45; const k = 1 + 0.07 * Math.sin(a * 7 + v * 5) * v + 0.1 * v; return [sq(Math.cos(a)) * (w / 2) * k, v * h + 0.008 * Math.sin(a * 6) * v, sq(Math.sin(a)) * (d / 2) * k]; }, { uv: (u, v) => print(14)((u * 2) % 1, 0.98 - v * 0.7), closed: true });
  }
  // A canvas shoe, red with a white rubber sole and toe.
  function shoe(p, x, y, z, turn) {
    const s = standing(p, [x, y, z], turn);
    const foot = new THREE.Shape();
    foot.moveTo(-0.03, -0.12).bezierCurveTo(-0.05, -0.04, -0.05, 0.08, -0.03, 0.12).bezierCurveTo(-0.01, 0.145, 0.02, 0.145, 0.036, 0.115).bezierCurveTo(0.052, 0.07, 0.03, -0.03, 0.032, -0.12).bezierCurveTo(0.02, -0.14, -0.02, -0.14, -0.03, -0.12);
    s(milk, soften(cut(foot, 0.028, 0.007, { curve: 3 })), [0, 0.014, 0], [Math.PI / 2, 0, 0]);
    s(canvasRed, surface(7, 5, (u, v) => { const back = v < 0.42; const q = back ? (u < 0.5 ? u * 0.55 : 1 - (1 - u) * 0.55) * Math.PI : u * Math.PI; const up = v < 0.45 ? 0.088 : 0.088 - (v - 0.45) * 0.1; return [Math.cos(q) * (0.034 + 0.012 * Math.sin(v * 2.6)), 0.024 + Math.sin(q) * up, -0.115 + v * 0.215]; }));
    s(milk, new THREE.SphereGeometry(0.043, 9, 3, 0, TAU, 0, Math.PI / 2), [0.002, 0.02, 0.09], [0, 0, 0], [0.95, 0.8, 1.05]);
    for (let k = 0; k < 4; k += 1) s(milk, sweep([[-0.022, 0.104 - k * 0.011, k * 0.02], [0.022, 0.104 - k * 0.011, 0.006 + k * 0.02]], 0.0035));
  }
  // Folded linen in a pile, each piece's fold to the front, none quite square on the last. `nu` 3 rounds its ends too.
  function stack(s, x, y, z, names, w, d, nu = 1) {
    let up = y;
    names.forEach((name, k) => {
      const thick = 0.045 + 0.028 * scatter(k * 3 + x * 7 + y);
      const wide = w * (0.88 + 0.12 * scatter(k * 5 + x));
      const map = cloth(name);
      const turn = [0, (scatter(k * 11 + y) - 0.5) * 0.1, 0];
      const at = [x + (scatter(k + y) - 0.5) * 0.02, up, z + (scatter(k * 7 + x) - 0.5) * 0.02];
      const layers = plain ? 2 : 3;
      const line = [];                                                       // front to back over the top, the folds of its edge drawn as rolls
      for (let i = 0; i <= layers * 2; i += 1) line.push([d / 2 - (i % 2 ? 0 : 0.021) - 0.004 * scatter(i + k * 5), (i / (layers * 2)) * thick]);
      line.push([-d / 2, thick - 0.002]);
      if (nu === 3) line.push([-d / 2, 0.002]);
      // Its edges turn over softly: the shading goes round where the top meets the ends.
      const soft = (made, turned) => { const n = made.attributes.normal; const p = made.attributes.position; for (let i = 0; i < n.count; i += 1) n.setXYZ(i, ...turned(p.getX(i) / wide * 2, p.getY(i) / thick, p.getZ(i) / d * 2, V(n.getX(i), n.getY(i), n.getZ(i))).normalize().toArray()); return made; };
      s(linen, soft(surface(nu, line.length - 1, (u, v) => { const [n, h] = line[Math.round(v * (line.length - 1))]; if (nu === 1) return [(u - 0.5) * wide, h, n]; const k = Math.round(u * 3); return [[-0.5, -0.455, 0.455, 0.5][k] * wide, k % 3 ? h : thick / 2, n * (k % 3 ? 1 : 0.96)]; }, { uv: (u, v) => map(u * 0.9, v * 0.6) }), (x1, y1, z1, n) => n.add(V(x1 * 0.75, 0, z1 < 0 ? -0.4 : 0))), at, turn);
      if (nu === 1) for (const e of [-1, 1]) s(linen, soft(surface(1, 1, (u, v) => [e * wide * 0.497, v * thick, (e > 0 ? 0.5 - u : u - 0.5) * d * 0.97], { uv: (u, v) => map(0.1 + u * 0.4, 0.3 + v * 0.05) }), (x1, y1, z1) => V(e, y1 * 1.7 - 0.7, z1 * 0.5)), at, turn);
      up += thick * 0.97;
    });
    return up;
  }

  ///////////////
  // At the far end
  ///////////////

  // The great drum: a washing machine as tall as the wall, its brass porthole wide enough to walk in at,
  // turning over a load of curtains.
  const flywheel = new THREE.Group();
  function greatDrum() {
    const [x, y, z] = [-0.5, 1.5, -12.35];
    const s = standing(pile, [x, D, z]);
    s(copper, facing([[1.45, -1.1], [1.45, -0.09], [1.42, -0.03], [1.34, 0], [1.12, 0.012]], 48), [0, y, 0]);
    if (!plain) for (let k = 0; k < 32; k += 1) { const a = (k / 32) * TAU; s(brass, new THREE.ConeGeometry(0.022, 0.018, 6, 1, true).rotateX(Math.PI / 2), [Math.cos(a) * 1.385, y + Math.sin(a) * 1.385, -0.01]); }
    s(brass, facing([[1.17, 0.0], [1.16, 0.06], [1.1, 0.09], [1.05, 0.13], [0.99, 0.12], [0.95, -0.02]], 36), [0, y, 0]);
    for (let k = 0; k < 16; k += 1) { const a = ((k + 0.5) / 16) * TAU; s(iron, new THREE.ConeGeometry(0.038, 0.05, 6, 1, true).rotateX(Math.PI / 2), [Math.cos(a) * 1.115, y + Math.sin(a) * 1.115, 0.072]); }
    s(brass, block(0.16, 0.5, 0.1, 0.025), [-1.2, y, 0.05]);
    for (const e of [-0.16, 0.16]) s(iron, sweep([[-1.22, y + e, 0.03], [-1.22, y + e, 0.16]], 0.03));
    wheel(s, 1.24, y, 0.08, 0, 0.17);
    const lens = facing(Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * 0.95; return [Math.sin(a) * 1.18, Math.cos(a) * 1.18 - 0.66]; }).reverse(), 30);
    const uv = lens.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + lens.attributes.position.getX(i) / 1.96, 0.5 + lens.attributes.position.getY(i) / 1.96);
    s(glass, lens, [0, y, 0]);
    churn([x, D + y, z - 0.03], 0, 0.98, 0.9, ['damask', 'paisley', 'tartan', 'wine', 'butter'], 2);
    // Its cradle, its brass plate, and the wheel that drives it.
    for (const e of [-1, 1]) {
      s(cast, soften(cut(outline([[e * 0.55, 0], [e * 1.55, 0], [e * 1.55, 0.14], [e * 1.38, 0.3], [e * 1.36, 0.95], [e * 1.18, 0.72], [e * 0.9, 0.42], [e * 0.6, 0.24]].slice()[e > 0 ? 'slice' : 'reverse']()), 0.2, 0.025)), [0, 0, -0.12]);
      s(cast, block(0.5, 0.06, 0.4, 0.015), [e * 1.15, 0.03, 0]);
    }
    s(brass, block(0.62, 0.17, 0.02, 0.0101), [0, y + 1.27, 0.02], [-0.1, 0, 0]);
    s(printed, face(0.07, 7, 24), [0, y + 1.27, 0.034], [-0.1, 0, 0]);
    flanged([[x - 0.9, D + 2.55, z - 0.5], [x - 0.9, -1.5, z - 0.5], [x - 0.9, -1.5, HALL.z1 + 0.1]], 0.09);
    flanged([[x + 0.9, D + 2.55, z - 0.5], [x + 0.9, -1.75, z - 0.5], [x + 0.9, -1.75, HALL.z1 + 0.1]], 0.07);
    flywheel.position.set(x + 1.78, D + 1.35, z - 0.35);
    room.add(flywheel);
    const w = seenHeap(flywheel, [[-3, 0, 9], [3, 0, 9], [-3, 1, 2], [3, 1, 2]]);
    const spun = standing(w, [0, 0, 0]);
    spun(cast, facing([[0.42, -0.05], [0.5, -0.05], [0.5, 0.05], [0.42, 0.05], [0.42, -0.05]], 20));
    for (let k = 0; k < 5; k += 1) spun(cast, sweep([[0.06, 0, 0], [0.18, 0.05, 0], [0.32, 0.05, 0], [0.44, 0, 0]], 0.022), [0, 0, 0], [0, 0, (k / 5) * TAU]);
    spun(brass, facing([[0.001, -0.08], [0.08, -0.08], [0.09, 0], [0.07, 0.06], [0.03, 0.09], [0.001, 0.09]], 20));
    w.done();
    s(cast, soften(cut(outline([[1.5, 0], [2.08, 0], [1.9, 0.5], [1.84, 1.35], [1.72, 1.35], [1.68, 0.5]]), 0.07, 0.015)), [0, 0, -0.55]);
    dusk.put(x, z - 0.2, 4.6, 2.2);
  }

  // The folding table with its piles, the ironing board, the tall presses along the back.
  function tables() {
    const t = standing(pile, [2.2, D, -9.0], 0);
    t(wood, block(0.98, 2.2, 0.055, 0.014), [0, 0.86, 0], [Math.PI / 2, 0, 0]);
    t(dark, block(0.8, 0.12, 0.03, 0.006), [0, 0.76, 0.98]);
    t(dark, block(0.8, 0.12, 0.03, 0.006), [0, 0.76, -0.98]);
    for (const e of [-1, 1]) t(dark, block(1.96, 0.12, 0.03, 0.006), [e * 0.4, 0.76, 0], [0, Math.PI / 2, 0]);
    for (const x of [-0.4, 0.4]) for (const z of [-0.98, 0.98]) t(dark, lathe([[0.045, 0], [0.034, 0.08], [0.056, 0.32], [0.036, 0.48], [0.05, 0.64], [0.05, 0.82]], 9), [x, 0, z]);
    t(wood, block(0.84, 1.9, 0.03, 0.008), [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    const turned = (x, y, z, a) => standing(pile, [2.2 + x, D + y, -9.0 + z], a);
    stack(turned(-0.2, 0.888, 0.74, -Math.PI / 2), 0, 0, 0, ['white', 'ticking', 'white', 'indigo', 'white', 'rose'], 0.46, 0.34, 3);
    stack(turned(-0.18, 0.888, 0.2, -Math.PI / 2 + 0.1), 0, 0, 0, ['damask', 'wine', 'paisley'], 0.44, 0.34, 3);
    stack(turned(0.22, 0.888, -0.3, Math.PI / 2), 0, 0, 0, ['tartan', 'butter', 'sage', 'white'], 0.44, 0.32, 3);
    stack(turned(0, 0.215, 0.5, -Math.PI / 2), 0, 0, 0, ['white', 'white', 'gingham', 'white'], 0.6, 0.5);
    stack(turned(0, 0.215, -0.4, -Math.PI / 2), 0, 0, 0, ['moss', 'camel', 'fairisle'], 0.6, 0.5);
    irons(t, -0.16, 0.888, -0.78, 0.9);
    t(linen, surface(12, 8, (u, v) => {                                    // a sheet half folded, hanging off its edge
      const q = (v - 0.3) * 1.15;
      const off = Math.max(0, -0.49 - (-0.1 - q * 0.8));
      const x = Math.max(-0.505, -0.1 - q * 0.8);
      return [x - (off > 0 ? 0.012 + 0.09 * off * (Math.sin(u * 16) + 0.6 * Math.sin(u * 29 + 1)) : 0), 0.9 + 0.006 * Math.sin(u * 8 + v * 5) - off * 1.05, -0.62 + u * 0.7 + off * 0.03 * Math.sin(u * 9)];
    }, { uv: cloth('white') }));
    dusk.put(2.2, -9.0, 2.0, 3.2);
    hamper(2.42, -12.75, 0.27, 0.46, 2, ['tartan', 'white', 'sage'], 1.25);
    // The ironing board on its crossed legs, a sheet half done, an iron on its heel.
    const s = standing(pile, [4.35, D, -12.3], 1.25);
    const y = 0.9;
    const top = new THREE.Shape();
    top.moveTo(-0.19, 0.7).lineTo(0.19, 0.7).lineTo(0.19, -0.2).bezierCurveTo(0.18, -0.5, 0.1, -0.74, 0, -0.74).bezierCurveTo(-0.1, -0.74, -0.18, -0.5, -0.19, -0.2).closePath();
    s(milk, soften(cut(top, 0.05, 0.018, { curve: 7, segs: 1 })), [0, y, 0], [Math.PI / 2, 0, 0]);
    for (const [a, w] of [[1, 0.14], [-1, 0.1]]) for (const x of [-w, w]) s(wood, sweep([[x, 0.01, a * 0.48], [x, y - 0.04, -a * 0.38]], 0.018));
    for (const [z, w] of [[0.42, 0.16], [-0.42, 0.12]]) s(wood, sweep([[-w, 0.07, z], [w, 0.07, z]], 0.014));
    s(linen, surface(15, 9, (u, v) => {
      const x = 0.95 * (v - 0.42);
      const past = Math.max(0, Math.abs(x) - 0.2);
      const fold = past * (0.2 * Math.sin(u * 17 + 1) + 0.12 * Math.sin(u * 31 + 2));
      return [Math.sign(x) * (Math.min(Math.abs(x), 0.2) + Math.min(past, 0.022) + fold * 0.5), y + 0.032 - Math.max(0, past - 0.012) * 1.25, -0.1 + (u - 0.5) * 0.78 + fold * 0.3];
    }, { uv: cloth('ticking') }));
    dusk.put(4.4, -12.3, 1.8, 1.3);
    // Two presses of pigeonholes against the back wall, full of linen.
    for (const [px, seed] of [[-5.78, 0]]) {
      const p = standing(pile, [px, D, HALL.z1 + 0.19]);
      const [w, h, d] = [1.56, 2.3, 0.36];
      for (const x of [-w / 2, 0, w / 2]) p(dark, block(0.045, h, d, 0.008), [x, h / 2, 0]);
      p(dark, block(w + 0.12, 0.07, d + 0.08, 0.02), [0, h, 0.02]);
      p(dark, block(w + 0.06, 0.13, d + 0.04, 0.016), [0, 0.065, 0.01]);
      p(dark, panel(w, h), [0, h / 2, -d / 2 + 0.03]);
      [0.14, 0.62, 1.04, 1.42, 1.8].forEach((up, r) => {
        p(dark, block(w, 0.03, d - 0.02, 0.006), [0, up, 0]);
        for (const x of [-0.39, 0.39]) {
          const n = r === 0 ? 4 : 2 + Math.floor(scatter(r * 3 + x + seed) * 2.6);
          const names = Array.from({ length: n }, (_, i) => ['white', 'butter', 'sage', 'white', 'ticking', 'indigo', 'gingham', 'white', 'rose', 'tartan', 'white', 'damask', 'moss', 'wine'][Math.floor(scatter(i * 3 + r * 7 + x * 5 + seed) * 14)]);
          stack(p, x + (scatter(r + x) - 0.5) * 0.08, up + 0.016, 0.02, names, 0.6, 0.28);
        }
      });
      dusk.put(px, HALL.z1 + 0.3, 2.2, 1.0);
    }
    // Under the stair: peg baskets, a tub and a broom left there.
    const u = standing(pile, [-3.5, D, -4.35], 0.3);
    u(steel, lathe([[0.27, 0.01], [0.33, 0.34], [0.345, 0.35], [0.33, 0.36], [0.31, 0.3], [0.255, 0.04]], 24));
    u(water, new THREE.CircleGeometry(0.3, 28).rotateX(-Math.PI / 2), [0, 0.26, 0]);
    dusk.put(-3.5, -4.35, 1.3, 1.3);
    u(wood, sweep([[0.52, 0.014, 0.25], [-0.09, 0.99, -0.04]], 0.014));                      // the stick across its rim
  }
  // A flat iron standing at (x, y, z).
  function irons(p, x, y, z, turn, size = 1, metal = iron) {
    const s = standing(p, [x, y, z], turn);
    s.base.scale(V(size, size, size));
    const sole = new THREE.Shape();
    sole.moveTo(-0.055, -0.08).lineTo(0.055, -0.08).lineTo(0.055, 0).bezierCurveTo(0.05, 0.06, 0.02, 0.1, 0, 0.115).bezierCurveTo(-0.02, 0.1, -0.05, 0.06, -0.055, 0).closePath();
    s(metal, soften(cut(sole, 0.05, 0.008, { curve: 4 })), [0, 0.03, 0], [-Math.PI / 2, 0, 0]);
    s(iron, sweep([[0, 0.05, 0.06], [0, 0.125, 0.06], [0, 0.125, -0.06], [0, 0.05, -0.06]], 0.008, { bend: 0.03 }));
    s(wood, facing([[0.009, -0.05], [0.017, -0.04], [0.021, 0], [0.017, 0.04], [0.009, 0.05]], 14), [0, 0.125, 0]);
  }

  // The mangle: cast-iron sides, two wooden rollers, a great spoked wheel, a sheet going through.
  function mangle(at, turn) {
    const s = standing(pile, at, turn);
    const wide = 0.7;
    const side = outline([[-0.26, 0], [-0.15, 0], [-0.1, 0.12], [0.1, 0.12], [0.15, 0], [0.26, 0], [0.21, 0.1], [0.12, 0.5], [0.09, 0.78], [0.1, 1.24], [0.06, 1.34], [-0.06, 1.34], [-0.1, 1.24], [-0.09, 0.78], [-0.12, 0.5], [-0.21, 0.1]]);
    side.holes.push(outline([[-0.1, 0.22], [-0.05, 0.6], [0.05, 0.6], [0.1, 0.22]]), outline([[-0.045, 0.72], [-0.045, 1.22], [0.045, 1.22], [0.045, 0.72]]));
    for (const x of [-1, 1]) {
      s(cast, cut(side, 0.05, 0.012), [x * (wide / 2 + 0.05), 0, 0], [0, Math.PI / 2, 0]);
      for (const y of [0.8, 0.985]) s(brass, facing([[0.032, -0.036], [0.032, 0.03], [0.001, 0.036]], 16), [x * (wide / 2 + 0.05), y, 0], [0, Math.PI / 2, 0]);
    }
    for (const y of [0.17, 1.3]) s(cast, sweep([[-wide / 2 - 0.05, y, 0], [wide / 2 + 0.05, y, 0]], 0.028));
    wheel(s, 0, 1.36, 0, 0, 0.09, -Math.PI / 2);
    for (const y of [0.8, 0.985]) {
      const roller = facing([[0.02, -wide / 2 + 0.01], [0.09, -wide / 2 + 0.02], [0.09, wide / 2 - 0.02], [0.02, wide / 2 - 0.01]], 14);
      for (let i = 0; i < roller.attributes.uv.count; i += 1) roller.attributes.uv.setXY(i, roller.attributes.uv.getX(i) * 0.56, roller.attributes.position.getZ(i));
      s(wood, roller, [0, y, 0], [0, Math.PI / 2, 0]);
    }
    s(steel, sweep([[-wide / 2 - 0.16, 0.985, 0], [-wide / 2 + 0.03, 0.985, 0]], 0.016));
    const w = standing(s, [-wide / 2 - 0.14, 0.985, 0], -Math.PI / 2);
    w(cast, new THREE.TorusGeometry(0.3, 0.022, 3, 18));
    for (let k = 0; k < 5; k += 1) w(cast, sweep([[0.03, 0, 0], [0.15, 0.045, 0], [0.295, 0, 0]], 0.012), [0, 0, 0], [0, 0, (k / 6) * TAU]);
    w(brass, facing([[0.001, -0.03], [0.045, -0.03], [0.05, 0], [0.04, 0.02], [0.02, 0.035], [0.001, 0.035]], 20));
    w(wood, facing([[0.01, 0], [0.02, 0.01], [0.017, 0.05], [0.022, 0.09], [0.018, 0.11], [0.001, 0.115]], 14), [0.21, 0.21, 0.01]);
    for (const [q, tip] of [[-0.21, 0.12], [0.2, 0.34]]) s(wood, block(wide - 0.02, 0.024, 0.26, 0.007), [0, q < 0 ? 0.86 : 0.83, q], [tip, 0, 0]);
    const run = [[-0.36, 0.86], [-0.3, 0.9], [-0.2, 0.9], [-0.1, 0.897], [0, 0.893], [0.09, 0.885], [0.16, 0.87], [0.22, 0.845], [0.3, 0.81], [0.35, 0.75], [0.37, 0.68], [0.372, 0.6], [0.365, 0.5], [0.36, 0.4], [0.34, 0.32]];
    s(linen, surface(11, run.length - 1, (u, v) => { const [z, y] = run[Math.round(v * (run.length - 1))]; const loose = Math.max(0, v - 0.55) * 2.2 + Math.max(0, 0.15 - v) * 3; return [(u - 0.5) * (0.58 - 0.12 * Math.max(0, v - 0.6)), y + 0.004, z + loose * (0.026 * Math.sin(u * 19) + 0.014 * Math.sin(u * 31 + 1))]; }, { uv: cloth('ticking') }));
    s(steel, lathe([[0.22, 0.012], [0.27, 0.3], [0.282, 0.31], [0.262, 0.31], [0.25, 0.24]], 18), [0, 0, 0.42]);
    s(linen, wad(0.2, 5, 'white'), [0, 0.24, 0.42], [0, 1, 0], [1.1, 0.6, 1.1]);
    dusk.put(at[0], at[2], 1.4, 1.5);
  }

  ///////////////
  // On the landing
  ///////////////

  const ringing = new THREE.Group();
  function landing() {
    // A linen press of open shelves beside the door, the bells that ring from the other rooms over it.
    const p = standing(pile, [1.5, 0, WELL.z0 - 0.14], Math.PI);
    const [w, h, d] = [1.36, 2.0, 0.26];
    for (const x of [-w / 2, 0.02, w / 2]) p(dark, block(0.04, h, d, 0.008), [x, h / 2, 0]);
    p(dark, block(w + 0.1, 0.06, d + 0.06, 0.016), [0, h, 0.01]);
    p(dark, block(w + 0.05, 0.11, d + 0.03, 0.014), [0, 0.055, 0]);
    p(dark, panel(w, h), [0, h / 2, -d / 2 + 0.02]);
    [0.12, 0.56, 0.95, 1.32, 1.67].forEach((y, r) => {
      p(dark, block(w, 0.026, d - 0.02, 0.006), [0, y, 0]);
      [-0.33, 0.35].forEach((x, k) => {
        if (r > 1 && r < 4 && k === 1) return;              // the suds' bay
        const n = r === 0 ? 4 : 2 + Math.floor(scatter(r * 3 + k) * 2.6);
        stack(p, x, y + 0.013, 0.01, Array.from({ length: n }, (_, i) => ['white', 'butter', 'sage', 'white', 'ticking', 'indigo', 'gingham', 'white', 'rose'][(i * 2 + r * 3 + k * 5) % 9]), 0.5, 0.2);
      });
    });
    stains(room, [1.5, 0, WELL.z0 - 0.14], Math.PI, light.uniforms.breath, 0.04, w / 2 - 0.02, [[0.963, 0.344], [1.333, 0.324]], -d / 2 + 0.022);
    dusky.put(1.5, -0.7, 1.9, 0.8);
    const b = standing(pile, [0, 2.62, WELL.z0 - 0.03], Math.PI);
    b(dark, block(1.6, 0.32, 0.04, 0.012), [0, 0.02, 0]);
    for (const y of [-0.14, 0.18]) b(brass, block(1.6, 0.018, 0.052, 0.005), [0, y, 0]);
    for (let k = 0; k < 6; k += 1) {
      const x = -0.65 + k * 0.26;
      const [c, r] = [k % 2, Math.floor(k / 2)];
      const plate = new THREE.PlaneGeometry(0.18, 0.066);
      const at = print(9);
      for (let i = 0; i < 4; i += 1) plate.attributes.uv.setXY(i, ...at((c + plate.attributes.uv.getX(i)) / 2, (r + 1 - plate.attributes.uv.getY(i)) / 4));
      b(printed, plate, [x, -0.08, 0.0225]);
      b(steel, sweep([[x, 0.13, 0.02], [x, 0.12, 0.05], [x, 0.06, 0.055]], 0.004, { sides: 3 }));
      const bell = lathe([[0.04, 0], [0.028, 0.018], [0.023, 0.04], [0.004, 0.06]], 9);
      if (k === 0) { ringing.position.set(...V(x, 0.085, 0.055).applyMatrix4(b.base).toArray()); ringing.add(new THREE.Mesh(bell.translate(0, -0.075, 0), brass)); room.add(ringing); } else b(brass, bell, [x, 0.01, 0.055], [0, 0, (scatter(k) - 0.5) * 0.16]);
    }
    // At the end of the gallery the winch that brings the lines in, its rope in hanks on their cleats.
    const g = standing(pile, [WELL.x1 - 0.12, 0, -4.28], -Math.PI / 2);
    g(cast, block(0.2, 0.5, 0.04, 0.012), [0, 1.25, -0.08]);
    g(wood, facing([[0.07, -0.03], [0.1, -0.02], [0.06, 0.0], [0.06, 0.1], [0.1, 0.12], [0.07, 0.13]], 12), [0, 1.3, 0]);
    for (let k = 0; k < 2; k += 1) g(rope, new THREE.TorusGeometry(0.068, 0.014, 3, 9), [0, 1.3, 0.014 + k * 0.021]);
    g(brass, sweep([[0, 1.3, 0.14], [0, 1.3, 0.17], [0.13, 1.18, 0.17], [0.13, 1.18, 0.26]], 0.012, { bend: 0.02 }));
    for (const [x, y] of [[0.42, 1.45], [0.62, 1.3], [0.82, 1.45]]) {
      g(brass, sweep([[x, y + 0.08, 0.0], [x, y, 0.03], [x, y - 0.08, 0.0]], 0.012, { bend: 0.03 }));
      for (let k = 0; k < 1; k += 1) g(rope, sweep(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [x + 0.055 * Math.sin(a) * (1 + 0.1 * k), y - 0.14 - 0.17 * Math.cos(a) - 0.012 * k, 0.03 + 0.01 * k]; }), 0.0075, { sides: 4 }));
      g(rope, sweep([[x, y, 0.03], [x + 0.02, 3.2 + x, 0.02]], 0.0075));
    }
    for (const s of [-1, 1]) { const a = standing(pile, [s < 0 ? WELL.x0 + 0.01 : WELL.x1 - 0.01, 1.9, -3.1], (-s * Math.PI) / 2); if (s < 0) a(brass, facing([[0.07, 0], [0.07, 0.012], [0.03, 0.03], [0.02, 0.06]], 20)); }
  }

  ///////////////
  // The lines
  ///////////////

  // Lines strung over the well and between the columns, from pulley to pulley, and what is pegged on them.
  function strung() {
    const coats = [];                                                       // the models that come after: [name, frame, dye]
    const stand = [];                                                       // what hangs there where they cannot be read
    const sheets = [];
    const line = (a, b, sag) => {
      const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      put(rope, sweep(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.0075, { sides: 3 }));
      put(rope, sweep([[a[0], a[1] + 0.13, a[2]], [b[0], b[1] + 0.13, b[2]]], 0.006));
      const turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      for (const [p, s] of [[a, 1], [b, -1]]) {
        const w = standing(pile, [p[0], p[1] + 0.065, p[2]], turn);
        w(brass, facing([[0.062, -0.012], [0.05, 0], [0.062, 0.012]], 7));
        w(iron, new THREE.BoxGeometry(0.12, 0.022, 0.05), [-s * 0.055, 0, 0]);
      }
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const pegs = (list, p) => list.forEach(([x, y]) => { const c = Math.cos(turn); const s = Math.sin(turn); put(wood, new THREE.BoxGeometry(0.011, 0.085, 0.022), [p[0] + x * c, p[1] + (y ?? 0) - 0.012, p[2] - x * s], [0, turn, (scatter(x * 7 + p[0]) - 0.5) * 0.3]); });
      return {
        at: (m) => at(m / long),
        turn,
        // `made` from laundry-cloth.js pegged `m` metres along, in the cloth `name`.
        peg(made, name, m, { flip = 0, size = 1, pegged = true } = {}) {
          const p = at(m / long);
          hang(fabric, made.geometry(name), p, turn + flip, scatter(m * 3 + a[1]), size);
          if (pegged && made.pegs && made.held !== 'hanger') pegs(made.pegs, p);
          if (made.held === 'hanger') {
            const s = standing(pile, p, turn + flip);
            s(wood, sweep([[-0.21, -0.155, 0], [-0.1, -0.1, 0], [0, -0.075, 0], [0.1, -0.1, 0], [0.21, -0.155, 0]], 0.012, { sides: 4 }));
            s(steel, sweep([[0, -0.08, 0], [0, -0.02, 0], [0.024, 0.006, 0], [0, 0.026, 0], [-0.022, 0.012, 0]], 0.004, { sides: 3 }));
          }
          return p;
        },
        // A coat, one of the wardrobe's own models, on its hanger; `dye` for those that take one.
        coat(name, m, dye = null, turned = 0) {
          const p = at(m / long);
          coats.push([name, new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn + turned), V(1, 1, 1)), dye]);
          stand.push([p, turn + turned, name]);
        },
        shade(m, w, top, low) { const p = at(m / long); sheets.push([p[0] - w / 2, p[0] + w / 2, p[1] - low, p[1] - top, p[2]]); },
      };
    };
    const big = sheet(1.75, 1.45, { seed: 2, nu: 20, nv: 9 });
    const small = sheet(0.95, 0.8, { pegs: 3, nu: 12, nv: 7, seed: 5, slack: 0.86 });
    const over = thrown(0.62, 1.5, { seed: 4, nu: 8, nv: 12 });
    const jumper = garment({ seed: 2 });
    const upside = garment({ held: 'pegs', seed: 5, plump: 0.035, angle: 0.55, wide: 0.56, long: 0.74, cuff: 0.12 });
    const jacket = garment({ wide: 0.52, long: 0.76, seed: 7, plump: 0.056, angle: 0.95, cuff: 0.13, waist: 0.9, hem: 1.06 });
    const pants = legs({ seed: 3 });

    const l = WELL.x0 + 0.14;
    const r = WELL.x1 - 0.14;
    // Nearest the window, the coats.
    const a = line([l, 3.7, -4.02], [r, 3.78, -4.02], 0.16);
    a.coat('gown', 0.55, '#8FA6C0', 0.1);
    a.coat('greatcoat', 1.25, '#3A4256', -0.06);
    a.peg(pants, 'pinstripe', 1.82);
    a.coat('brocade', 5.62, null, 0.08);
    a.coat('frockcoat', 6.32, '#2E4A3A', -0.1);
    a.coat('hussar', 7.0, null, 0.05);
    a.shade(6.3, 2.0, 0, 1.3);
    // Then the knitwear, across the light.
    const b = line([l, 3.42, -3.3], [r, 3.36, -3.3], 0.2);
    b.peg(jacket, 'jacket', 0.8, { flip: 0.12 });
    b.peg(jumper, 'pullover', 1.75, { flip: -0.1 });
    b.peg(upside, 'shirt', 5.45, { flip: 0.05 });
    b.peg(jumper, 'cricket', 6.35, { flip: 0.14 });
    b.shade(5.9, 1.5, 0, 0.8);
    // High up under the vault, sheets and what is long.
    const c = line([l, 4.9, -2.55], [r, 4.8, -2.55], 0.24);
    c.peg(big, 'white', 1.9);
    c.peg(over, 'paisley', 3.55, { pegged: false });
    c.peg(big, 'ticking', 5.2, { flip: Math.PI });
    c.shade(1.9, 1.5, 0, 1.4);
    c.shade(5.2, 1.5, 0, 1.4);
    // Highest, and nearer: small things in a row.
    const d = line([l, 5.05, -1.5], [r, 5.12, -1.5], 0.14);
    d.peg(upside, 'red', 4.75);
    // One below the landing, slantwise across the void.
    const e = line([GALLERY.x0 - 0.04, -0.34, -2.6], [-2.35, -0.3, WELL.z1 + 0.42], 0.1);
    e.peg(small, 'rose', 0.8);
    e.peg(upside, 'white', 1.62);
    e.peg(small, 'sage', 3.55);
    // And down in the hall, stockings between the columns where they clear a head.
    const row = (from, to, names, first) => {
      const s = line(from, to, 0.05);
      names.forEach((name, k) => { const m = first + k * 0.27; const p = s.at(m); hang(fabric, sock(name, { side: k % 2 ? 1 : -1, seed: k + first * 3, long: 0.3 + 0.08 * scatter(k) }), p, s.turn, scatter(k + m)); put(wood, new THREE.BoxGeometry(0.011, 0.08, 0.02), [p[0], p[1] - 0.01, p[2]], [0, s.turn, 0.1]); });
    };
    row([-1.68, -2.32, -7.5], [0.68, -2.32, -7.5], ['tartan', 'red', 'ticking', 'fairisle', 'moss', 'butter', 'indigo'], 0.36);
    // The scarf, very long: over the second line in swags, then down over the landing's rail.
    hang(knit, longScarf([[-1.72, 3.28, -3.3], [-0.62, 4.62, -2.55], [0.62, 4.6, -2.55], [1.55, 1.02, -2.26]], { slack: 1.12, tail: 0.85 }), [0, 0, 0], 0, 0.3);
    // A bow tie on two pegs.
    const tie = a.at(4.5);
    for (const s of [-1, 1]) put(canvasRed, cut(outline([[0, -0.014], [s * 0.066, -0.042], [s * 0.058, 0], [s * 0.066, 0.042], [0, 0.014]].slice()[s > 0 ? 'slice' : 'reverse']()), 0.018, 0.006), [tie[0], tie[1] - 0.055, tie[2]], [0, 0, 0.12]);
    put(canvasRed, block(0.026, 0.036, 0.026, 0.007), [tie[0], tie[1] - 0.055, tie[2]], [0, 0, 0.12]);
    sheets.slice(0, 8).forEach(([x0, x1, y0, y1, z], k) => { light.uniforms.sheets.value[k].set(x0, x1, y0, y1); light.uniforms.sheetAt.value[k] = z; });
    if (plain) stand.forEach(([p, turn], k) => hang(fabric, (k % 2 ? jacket : jumper).geometry(['wine', 'moss', 'damask', 'camel', 'red', 'tartan', 'indigo'][k % 7]), p, turn, k * 0.3, 1.12));
    return coats;
  }

  ///////////////
  // The lamps
  ///////////////

  function lamps() {
    const globe = (x, y, z, r, drop) => {
      put(brass, lathe([[0.07, drop], [0.07, drop - 0.02], [0.02, drop - 0.05]].reverse(), 20), [x, y, z]);
      put(brass, sweep([[x, y + drop, z], [x, y + r, z]], 0.011));
      put(brass, lathe([[r * 0.42, r * 0.9], [r * 0.6, r * 0.86], [r * 0.62, r * 0.98], [0.014, r * 1.3]], 12), [x, y, z]);
      put(bulb, new THREE.SphereGeometry(r, 16, 7), [x, y, z]);
    };
    globe(-0.5, -1.95, -9.0, 0.15, 1.28);
    globe(4.75, -1.95, -6.0, 0.13, 1.28);
    globe(3.0, -1.95, -12.0, 0.13, 1.285);
    const z = WELL.z0;
    put(brass, facing([[0.08, 0], [0.084, 0.014], [0.04, 0.03], [0.02, 0.05]], 24), [0.95, 2.2, z], [0, Math.PI, 0]);
    put(brass, sweep([[0.95, 2.2, z - 0.03], [0.95, 2.16, z - 0.22], [0.95, 2.18, z - 0.36], [0.95, 2.26, z - 0.36]], 0.013, { bend: 0.08, steps: 4 }));
    put(brass, lathe([[0.02, -0.03], [0.07, 0], [0.078, 0.03], [0.07, 0.034]], 22), [0.95, 2.26, z - 0.36]);
    put(bulb, new THREE.SphereGeometry(0.1, 14, 9), [0.95, 2.37, z - 0.36]);
  }

  ///////////////
  // Done, and moving
  ///////////////

  architecture();
  glooms();
  rose();
  stair();
  rails();
  greatCopper();
  pile.seenFrom(below(-5.4, 5.6, -0.9, -13.1, true));
  range();
  pile.seenFrom(EYES);
  mains();
  pile.seenFrom(below(-6.6, 5.0, -0.9, -13.1));
  troughs();
  washers();
  pile.seenFrom(below(-6.6, 5.6, -0.9, -11.9));
  greatDrum();
  pile.seenFrom(below(-6.6, 5.6, -0.9, -12.8));
  tables();
  mangle([4.75, D, -10.35], -1.25);
  pile.seenFrom(EYES.slice(8));
  landing();
  pile.seenFrom(EYES);
  const lines = strung();
  lamps();
  // The walls' own things (laundry-walls.js).
  const stuffs = { brass, copper, pipe, steel, iron, wood, dark, cast, rope, stone, milk, green, linen };
  // Where ribs come to the back wall behind the drum with no coral to run down it, a carved corbel takes them.
  for (const x of [AISLES[2], AISLES[3]]) { put(stone, lathe([[0.001, -0.5], [0.035, -0.49], [0.05, -0.44], [0.035, -0.4], [0.07, -0.34], [0.13, -0.2], [0.15, -0.1], [0.2, -0.05], [0.21, 0.02], [0.18, 0.05], [0.24, 0.1], [0.25, 0.17], [0.001, 0.18]], 24), [x, HALL.spring - 0.02, HALL.z1 + 0.02]); for (let k = 0; k < 5; k += 1) { const a = (k / 4 - 0.5) * 2.2; put(stone, new THREE.SphereGeometry(0.035, 9, 6), [x + Math.sin(a) * 0.15, HALL.spring - 0.18, HALL.z1 + 0.02 + Math.cos(a) * 0.15], [0, a, 0], [0.8, 2.1, 0.7]); } }
  const hangs = (made, at, turn, phase) => hang(fabric, made, at, turn, phase);
  pile.seenFrom(below(-5.4, 5.6, -0.9, -13.1, true));
  const row = tools(pile, stuffs, HALL.x0, D + 2.58, 0);
  row.rail(1.55, 2.95, 0);
  row.rail(3.32, 4.24, 6);
  row.rail(5.12, 6.52, 9);
  row.rail(8.72, 10.12, 14);
  pile.seenFrom(below(-6.6, 5.6, -0.9, -12.9));
  ironShelf(pile, stuffs, [2.55, D + 1.52, HALL.z1], 0, irons);
  for (const [x, z, r] of [[-0.5, -5.55, 0.26], [2.75, -5.9, 0.2], [-3.3, -11.7, 0.22]]) drain(pile, stuffs, x, D + 0.004, z, r);
  airer(pile, stuffs, hangs, [-3.2, D + 2.62, -9.0], 1.62, 0);
  pile.seenFrom(EYES);
  haberdashery(room, [HALL.x1 - 0.004, D + 1.0, -9.15], -Math.PI / 2);
  sockBoard(room, [HALL.x1 - 0.004, D + 1.86, -3.08], -Math.PI / 2, hangs);
  drumBoard(room, [-3.1, D + 1.02, HALL.z1 + 0.004], 0, light.uniforms.breath);
  weather(room, [WELL.x0 + 0.004, 0.86, -3.46], Math.PI / 2);
  // Round the rose, either side of it, and along the landing's rail: what is seen from the door.
  roseBlocks(pile, { ...stuffs, sea: plainly('#1C5E54', { rough: 0.1 }, { mirror: 1.3 }), ochre: plainly('#BE7E2A', { rough: 0.12 }, { mirror: 1.2 }) }, [ROSE.x, ROSE.y, WELL.z1], ROSE.r + 0.4);
  washDays(room, [-3.7, 1.42, WELL.z1 + 0.004], 0);
  changeHere(room, [2.74, 1.42, WELL.z1 + 0.004], 0);
  railThings(room, pile, stuffs, hangs, [-0.27, 0, LANDING.edge + 0.05]);
  notices(room, [
    { at: [2.3, D + 1.95, HALL.z0 - 0.004], turn: Math.PI, w: 0.82, h: 0.34, ground: '#EDE3C8', ink: '#1E3A6A', words: 'EMPTY ALL POCKETS|planets especially' },
    { at: [HALL.x0 + 0.004, D + 1.85, -11.5], turn: Math.PI / 2, w: 0.76, h: 0.36, ground: '#1E4A3A', ink: '#EFE4C4', words: 'WOOL IS NOT BOILED|He knows why' },
    { at: [HALL.x1 - 0.004, D + 1.8, -11.9], turn: -Math.PI / 2, w: 0.8, h: 0.36, ground: '#8E2018', ink: '#F4E8CC', words: 'DRY CLEAN ONLY|is an opinion' },
    { at: [4.62, D + 1.85, HALL.z1 + 0.004], turn: 0, w: 0.84, h: 0.34, ground: '#EDE3C8', ink: '#8E2018', words: 'TAKE THE SHIRT OFF FIRST|This has come up' },
  ]);

  pile.done();
  dusk.done();
  dusky.done();
  for (const [material, pieces] of washing) {
    const joined = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['hung', 2]]) {
      const all = new Float32Array(pieces.reduce((n, p) => n + p.attributes[name].array.length, 0));
      let at = 0;
      for (const p of pieces) { all.set(p.attributes[name].array, at); at += p.attributes[name].array.length; }
      joined.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    const mesh = new THREE.Mesh(joined, material);
    mesh.name = 'laundry-washing';
    room.add(mesh);
  }

  const floor = new THREE.Mesh(panel(HALL.x1 - HALL.x0, HALL.z0 - HALL.z1).rotateX(-Math.PI / 2), paving);
  floor.position.set((HALL.x0 + HALL.x1) / 2, D, (HALL.z0 + HALL.z1) / 2);
  floor.name = 'laundry-floor';
  room.add(floor);

  const seen = plain ? null : selfSeen(room, light, floor);
  const bank = steamBank(room, light, () => seen?.again());
  // The wardrobe's own coats come after the room is built, and are hung on the lines then.
  if (!plain) {
    const names = [...new Set(lines.map(([name]) => name))];
    bank.until(Promise.all(names.map((name) => loadProp(name).then((prop) => {
      const own = lines.filter(([each]) => each === name);
      const material = prop.material.clone();
      light(material, { through: 0.35, sway: 'coat', mirror: 0 });
      const mesh = new THREE.InstancedMesh(prop.geometry, material, own.length);
      own.forEach(([, frame, dye], i) => { mesh.setMatrixAt(i, frame); if (dye) mesh.setColorAt(i, new THREE.Color(dye).multiplyScalar(1.5)); });
      mesh.computeBoundingSphere();
      mesh.name = 'laundry-' + name;
      room.add(mesh);
      bank.hold([mesh]);
    }))).catch((error) => console.warn('laundry: some coats are not hung: ' + error.message)));
  }
  if (!plain) {
    const wells = [0, 2, 3].map((k) => RANGE.z0 - 0.95 - k * 1.8);
    steam(room, light, [
      ...wells.map((z) => [RANGE.x + 0.7, D + 1.15, z, 2.5, 0.8, 6, 0.8]),
      [COPPER.x - 0.46, D + 3.25, COPPER.z + 0.42, 5.2, 1.5, 7, 0.3],
      [COPPER.x + 0.7, D + 1.4, COPPER.z - 0.6, 7.6, 1.7, 7, 0.24],
      [4.95, D + 1.0, -4.55, 2.0, 0.6, 3, 0.24],
      [-2.9, D + 0.4, -3.2, 6.5, 1.8, 5, 0.2],
    ]);
  }

  const all = [];
  room.traverse((o) => { if (o.isMesh) all.push(o); });
  bank.hold(all);
  const fires = FIRES.map((k) => light.lamps[k].clone());
  const idle = (t, drive) => {
    dawn.tick(clock(t, drive));
    light.uniforms.breath.value = t;
    bank.tick();
    for (const { turning, load, pool, scum, k, r, deep } of turningDrums) {
      const spin = k === 2 ? t * 0.62 : k ? t * 1.7 : 5 * Math.sin(t * 0.32) + t * 0.5;
      turning.rotation.z = -spin;
      pool.rotation.z = 0.08 * Math.sin(t * (k === 2 ? 1.1 : 2.1) + k * 2);
      scum.rotation.z = -spin * 0.35 + k;
      load.forEach((each, i) => {                                            // carried up the side, then falling back through the water
        const p = (((spin * 0.17 + i / load.length) % 1) + 1) % 1;
        const up = Math.min(1, p / 0.66);
        const fall = Math.max(0, (p - 0.66) / 0.34);
        const a = -Math.PI / 2 - up * 2.35;
        const [x0, y0] = [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62];
        each.position.set(x0 * (1 - fall), y0 + (-r * 0.6 - y0) * fall * fall, -deep * (0.35 + 0.16 * Math.sin(i * 2.4 + t * 0.3)));
        each.rotation.set(spin * 0.7 + i, i * 2, -spin * 1.1 + i);
      });
    }
    flywheel.rotation.z = -t * 2.4;
    FIRES.forEach((k, i) => light.lamps[k].copy(fires[i]).multiplyScalar(0.84 + 0.1 * Math.sin(t * 7.3 + i * 2) + 0.07 * Math.sin(t * 17.1 + i) + 0.06 * Math.sin(t * 2.3 + i * 3)));
    ember.color.setScalar(1.05 + 0.16 * Math.sin(t * 6.1) + 0.1 * Math.sin(t * 13.7));
    const ring = t % 23;
    ringing.rotation.z = ring < 2.6 ? 0.4 * Math.sin(ring * 26) * Math.exp(-ring * 1.4) : 0;
    pilot[0].color.setScalar(0.85 + 0.15 * Math.sin(t * 2));
  };
  idle(0);
  return { idle };
}
