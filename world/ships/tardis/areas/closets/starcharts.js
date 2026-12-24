// The star chart room, behind its sonic door (kit.js has the room's coordinates): walls of rolled
// charts over plan chests, old maps of heavens, a round table whose glass glows with a chart, and
// over it a cage of brass holding a small sky of its own, turning.
import { THREE, std, basic, canvasTex, lighting, shadows, FLOOR_UP, FRONT } from './kit.js';
import { TAU, SERIF, hash, turned, slab, board, bar, bent, hoop, dial, stack, finishes, greenGlass, bankers, backs, shelve, book, rolled, roll, engrave, star, around, hemispheres } from './starry.js';

const TABLE = [0, -3.3];
const HUNG = 2.42;                                    // the middle of the hung sky

export function build(ctx) {
  const { room, half, deep, tall, plain } = ctx;
  const light = lighting(ctx, {
    lamps: [
      { at: [0, 1.5, TABLE[1]], color: '#7CC4F0', power: 2.0, reach: 1.0 },          // the lit chart, thrown up
      { at: [2.1, 1.35, -2.2], color: '#FFBE74', power: 4.0, reach: 1.25 },          // the green lamp on the right
      { at: [0, 2.75, -deep + 0.6], color: '#FFC47C', power: 3.0, reach: 1.4 },      // the lamps over the great map
      { at: [-1.35, 2.6, -2.6], color: '#FFB466', power: 3.6, reach: 1.5 },          // the roundels and the rail's lamp on the left
    ],
    sky: '#6E6474', bounce: '#4A3A2C',
  });
  const f = finishes(light, { lampLine: '#FFBC6C', window: '#58A8E0', to: [0, -0.35, -0.3] });
  const own = own0(light);
  const pile = stack(room);
  const soft = shadows(room);
  const at = { ctx, room, pile, soft, light, f, own, plain, half, deep, tall };
  shell(at);
  pigeonholes(at);
  mapWall(at);
  gallery(at);
  doorWall(at);
  const pulse = table(at);
  const turnSky = hungSky(at);
  const turnWorlds = orrery(at);
  const eyes = [1.4, 1.95].flatMap((y) => [[-0.6, y, 2.4], [0.6, y, 2.4], [-2.2, y, -0.8], [2.2, y, -0.8], [-2.2, y, -deep + 0.3], [2.2, y, -deep + 0.3]]);
  pile.done(eyes);
  soft.done();
  return { idle(t) { pulse(t); turnSky(t); turnWorlds(t); } };
}

function own0(light) {
  const tinted = (o) => { const m = std('#FFFFFF', { flat: false, ...o }); m.vertexColors = true; return m; };
  const spines = tinted({ rough: 0.48, emissive: '#0A0503' });
  spines.map = backs();
  const rolls = tinted({ rough: 0.8, emissive: '#120D07' });
  rolls.map = rolled();
  const lens = basic('#FFFFFF');
  lens.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [q, tone] of [[0, '#FFE9BC'], [0.42, '#FFBE66'], [0.72, '#C06C22'], [0.79, '#4A220A'], [0.83, '#C08A44'], [0.88, '#F0C880'], [0.95, '#8A5A28'], [1, '#2A1608']]) g.addColorStop(q, tone);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  return { spines: light(spines), rolls: light(rolls), lens, plain: light(tinted({ rough: 0.45, emissive: '#0A0604' })), glass: light(greenGlass()), bulb: basic('#FFF0CC') };
}

// The room's shell: a glossed herringbone floor, a coffered ceiling, blue damask walls.
function shell({ ctx, pile, light, f, own, half, deep, tall }) {
  const long = deep - FRONT, mid = -(FRONT + deep) / 2, w = ctx.c.w, t = ctx.c.t;
  const parquet = std('#FFFFFF', { rough: 0.26, flat: false, emissive: '#0A0503' });
  parquet.map = canvasTex(504, 504, (pen, W) => {
    pen.fillStyle = '#1C0E08'; pen.fillRect(0, 0, W, W);
    const N = 12, s = W / N, tones = ['#6E472E', '#5A3823', '#7E5535', '#65402A', '#54341F', '#845A3A'];
    const lay = (x, y, bw, bh, k) => {
      pen.fillStyle = tones[Math.floor(hash(k) * 6)];
      pen.fillRect(x + 0.8, y + 0.8, bw - 1.6, bh - 1.6);
      for (let q = 0; q < 8; q += 1) {
        pen.fillStyle = q % 2 ? 'rgba(24,10,4,0.28)' : 'rgba(255,200,140,0.1)';
        if (bw > bh) pen.fillRect(x + hash(k + q) * bw * 0.3 + 2, y + 3 + hash(k * 3 + q) * (bh - 6), bw * 0.66, 1);
        else pen.fillRect(x + 3 + hash(k * 3 + q) * (bw - 6), y + hash(k + q) * bh * 0.3 + 2, 1, bh * 0.66);
      }
    };
    // Boards three by one, each course a step on from the last; what runs off one edge comes in at the other.
    for (let x = 0; x < N; x += 1) for (let y = 0; y < N; y += 1) {
      const k = (((x - y) % 6) + 6) % 6;
      if (k === 0 || k === 5) for (const dx of [0, -W]) for (const dy of [0, -W]) lay(x * s + dx, y * s + dy, k ? s : s * 3, k ? s * 3 : s, x * 17 + y * 5 + k);
    }
  });
  parquet.map.wrapS = parquet.map.wrapT = THREE.RepeatWrapping;
  parquet.map.repeat.set(1 / 0.96, 1 / 0.96);
  parquet.bumpMap = parquet.map;
  parquet.bumpScale = 0.4;
  light(parquet);
  const plane = (wide, high) => slab(wide, high, 0.0002, 0.0001);
  const flat = (material, wide, high, spot, turn, tint) => pile.put(material, new THREE.PlaneGeometry(wide, high), spot, turn, 1, tint);
  const metres = (wide, high) => { const g = new THREE.PlaneGeometry(wide, high), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * wide, uv.getY(i) * high); return g; };
  pile.put(parquet, metres(half * 2, long).rotateX(-Math.PI / 2), [0, FLOOR_UP, mid]);
  pile.put(parquet, metres(w, FRONT).rotateX(-Math.PI / 2), [0, FLOOR_UP, -FRONT / 2]);

  const damask = std('#FFFFFF', { rough: 0.72, flat: false, emissive: '#04070C' });
  damask.map = canvasTex(512, 512, (pen, W) => {
    pen.fillStyle = '#1C4654'; pen.fillRect(0, 0, W, W);
    for (let k = 0; k < W; k += 3) { pen.fillStyle = 'rgba(8,26,34,' + (0.1 + hash(k) * 0.2) + ')'; pen.fillRect(k, 0, 1, W); }
    const motif = (x, y) => {
      pen.fillStyle = '#2E6A74'; pen.strokeStyle = '#2E6A74'; pen.lineWidth = 4;
      star(pen, x, y, 40, 8); star(pen, x, y, 22, 8, 0.39);
      pen.beginPath(); pen.arc(x, y, 56, 0, TAU); pen.stroke();
      for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU + 0.39; pen.beginPath(); pen.arc(x + Math.sin(a) * 78, y + Math.cos(a) * 78, 9, 0, TAU); pen.fill(); pen.beginPath(); pen.arc(x + Math.sin(a) * 78, y + Math.cos(a) * 78, 16, 0, TAU); pen.lineWidth = 2; pen.stroke(); }
    };
    for (const [x, y] of [[0, 0], [W, 0], [0, W], [W, W], [W / 2, W / 2]]) motif(x, y);
    for (const [x, y] of [[W / 2, 0], [W / 2, W], [0, W / 2], [W, W / 2]]) { pen.fillStyle = '#3A7A80'; star(pen, x, y, 18, 6); }
  });
  damask.map.wrapS = damask.map.wrapT = THREE.RepeatWrapping;
  damask.map.repeat.set(1 / 0.7, 1 / 0.7);
  light(damask);
  pile.put(damask, metres(long, tall), [half, tall / 2, mid], [0, -Math.PI / 2, 0]);
  pile.put(damask, metres(half * 2, tall), [0, tall / 2, -deep]);
  flat(f.dark, long, tall, [-half, tall / 2, mid], [0, Math.PI / 2, 0], '#8A7A72');
  for (const s of [-1, 1]) pile.put(damask, metres(half - w / 2, tall), [(s * (half + w / 2)) / 2, tall / 2, -FRONT], [0, Math.PI, 0]);
  pile.put(damask, metres(w, tall - t), [0, (tall + t) / 2, -FRONT], [0, Math.PI, 0]);
  for (const s of [-1, 1]) pile.put(f.dark, plane(FRONT, t), [(s * w) / 2, t / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
  pile.put(f.dark, plane(w, FRONT).rotateX(Math.PI / 2), [0, t, -FRONT / 2]);

  // The ceiling: painted night between beams, a gilt boss at every crossing.
  const night = std('#FFFFFF', { rough: 0.6, flat: false, emissive: '#FFFFFF', ei: 0.08 });
  night.map = night.emissiveMap = canvasTex(512, 512, (pen, whole) => {
    const W = whole / 2;
    for (let k = 0; k < 4; k += 1) {
      pen.save();
      pen.translate((k % 2) * W, Math.floor(k / 2) * W);
      const g = pen.createRadialGradient(W / 2, W / 2, 10, W / 2, W / 2, W * 0.7);
      g.addColorStop(0, '#264890'); g.addColorStop(1, '#0A1238');
      pen.fillStyle = g; pen.fillRect(0, 0, W, W);
      pen.strokeStyle = pen.fillStyle = '#E8B860';
      pen.lineWidth = 3; pen.strokeRect(12, 12, W - 24, W - 24);
      pen.lineWidth = 1; pen.strokeRect(19, 19, W - 38, W - 38);
      const c = W / 2;
      rings(pen, c, c, [[W * 0.37, 2], [W * 0.345, 0.8]]);
      pen.lineWidth = 1; ticks(pen, c, c, W * 0.345, W * 0.355, 120, 10, W * 0.37);
      for (const [x, y] of [[42, 42], [W - 42, 42], [42, W - 42], [W - 42, W - 42]]) star(pen, x, y, 14, 8);
      if (k === 0) { for (let j = 0; j < 32; j += 1) { const a = (j / 32) * TAU, q = W * (j % 2 ? 0.2 : 0.3); pen.beginPath(); pen.moveTo(c + Math.sin(a - 0.07) * W * 0.12, c - Math.cos(a - 0.07) * W * 0.12); pen.lineTo(c + Math.sin(a) * q, c - Math.cos(a) * q); pen.lineTo(c + Math.sin(a + 0.07) * W * 0.12, c - Math.cos(a + 0.07) * W * 0.12); pen.fill(); } pen.beginPath(); pen.arc(c, c, W * 0.105, 0, TAU); pen.fill(); }
      else if (k === 1) { pen.beginPath(); pen.arc(c, c, W * 0.17, 0, TAU); pen.fill(); pen.fillStyle = '#1C3878'; pen.beginPath(); pen.arc(c + W * 0.075, c - W * 0.03, W * 0.145, 0, TAU); pen.fill(); pen.fillStyle = '#E8B860'; for (let j = 0; j < 9; j += 1) { const a = (j / 9) * TAU; star(pen, c + Math.sin(a) * W * 0.26, c - Math.cos(a) * W * 0.26, 8, 6); } star(pen, c + W * 0.09, c - W * 0.03, 17, 8); }
      else engrave(pen, k === 2 ? 'eagle' : 'swan', c, c, W * 0.27, { ink: '#E8B860', gold: '#FFE8B0', wash: 'rgba(232,184,96,0.22)', hatch: 0.5, join: true, fine: 1.2 });
      pen.fillStyle = '#F4D490';
      for (let j = 0; j < 46; j += 1) star(pen, 24 + hash(j * 3 + k) * (W - 48), 24 + hash(j * 7 + k) * (W - 48), 1.2 + hash(j + k) ** 3 * 4, 4);
      pen.restore();
    }
  });
  light(night);
  const nx = 4, nz = 4;
  for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) {
    const k = (i + j * 2 + Math.floor(j / 2)) % 4, leaf = new THREE.PlaneGeometry((half * 2) / nx, long / nz), uv = leaf.attributes.uv;
    for (let q = 0; q < 4; q += 1) uv.setXY(q, ((k % 2) + uv.getX(q)) / 2, (1 - Math.floor(k / 2) + uv.getY(q)) / 2);
    pile.put(night, leaf, [-half + ((i + 0.5) * half * 2) / nx, tall, -FRONT - ((j + 0.5) * long) / nz], [Math.PI / 2, 0, 0]);
  }
  for (let i = 0; i <= nx; i += 1) pile.put(f.walnut, slab(i % nx ? 0.13 : 0.2, long, 0.12, 0.035), [-half + (i * half * 2) / nx, tall, mid], [Math.PI / 2, 0, 0], 1, '#C4AEA0');
  for (let j = 0; j <= nz; j += 1) pile.put(f.walnut, slab(half * 2, j % nz ? 0.13 : 0.2, 0.11, 0.035, 1, true), [0, tall, -FRONT - (j * long) / nz], [Math.PI / 2, 0, 0], 1, '#C4AEA0');
  for (let i = 1; i < nx; i += 1) for (let j = 1; j < nz; j += 1) if (i !== 2 || j !== 2) pile.put(f.brass, turned([[0, -0.055], [0.03, -0.04], [0.045, -0.018], [0.08, 0]], 9), [-half + (i * half * 2) / nx, tall - 0.12, -FRONT - (j * long) / nz]);

  // A frieze of roundels right round, over a brass-lined rail.
  const row = (place, wide, n, skip) => {
    place.put(f.dark, slab(wide, 0.42, 0.02, 0.004, 1, true), [0, 3.16, 0]);
    place.put(f.walnut, slab(wide, 0.09, 0.09, 0.04, 1, true), [0, 2.92, 0]);
    place.put(f.brass, slab(wide, 0.016, 0.014, 0.005, 1, true), [0, 2.975, 0.03]);
    for (let k = 0; k < n; k += 1) {
      const x = -wide / 2 + ((k + 0.5) * wide) / n;
      place.put(f.bronze, turned([[0.15, 0.02], [0.134, 0.055], [0.1, 0.035]], 6), [x, 3.16, 0], [Math.PI / 2, 0, 0]);
      if ((k * 5 + skip) % 7) place.put(own.lens, new THREE.CircleGeometry(0.108, 13), [x, 3.16, 0.034]);
      else place.put(f.iron, new THREE.CircleGeometry(0.108, 10), [x, 3.16, 0.034]);
    }
  };
  row(pile.on([-half, 0, mid], [0, Math.PI / 2, 0]), long, 9, 1);
  row(pile.on([half, 0, mid], [0, -Math.PI / 2, 0]), long, 9, 4);
  row(pile.on([0, 0, -deep]), half * 2, 9, 3);
  row(pile.on([0, 0, -FRONT], [0, Math.PI, 0]), half * 2, 9, 6);
}

// A plan chest w by h by d at a place, its drawers shallow, each with two brass cups and a card.
function chest(place, { f, own }, w, h, d, rows, seed) {
  place.put(f.dark, slab(w, h, d - 0.02, 0.01), [0, h / 2, 0]);
  place.put(f.dark, slab(w, 0.09, d + 0.01, 0.015, 1, true), [0, 0.045, 0]);
  place.put(f.walnut, board(w + 0.04, d + 0.05, 0.035, 0.012), [0, h + 0.035, d / 2]);
  const each = (h - 0.12) / rows, cup = turned([[0.034, 0], [0.025, 0.018], [0, 0.022]], 4, Math.PI / 2, Math.PI);
  for (let k = 0; k < rows; k += 1) {
    const y = 0.105 + (k + 0.5) * each, ajar = hash(seed * 7 + k * 3) > 0.86 ? 0.07 : 0;
    place.put(f.walnut, slab(w - 0.09, each - 0.014, 0.016 + ajar, ajar ? 0.01 : 0.016, 1, true), [0, y, d - 0.02], [0, 0, 0], 1, ['#F0E0D2', '#D6C4B6', '#E6D2C2', '#C8B6AA'][Math.floor(hash(k * 3 + seed) * 4)]);
    for (const s of [-1, 1]) {
      place.put(f.brass, cup, [s * w * 0.29, y + 0.006, d - 0.004 + ajar], [Math.PI / 2, 0, 0]);
    }
    place.put(own.plain, new THREE.PlaneGeometry(0.085, 0.034), [0, y, d - 0.002 + ajar], [0, 0, 0], 1, '#E8D8B0');
  }
}

// The left wall: three bays of deep pigeonholes, their charts rolled, tied and sealed, over plan
// chests, with a ladder on a brass rail.
function pigeonholes(at) {
  const { pile, f, own, half, deep, soft } = at;
  const mid = -(FRONT + deep) / 2, long = deep - FRONT, w = long / 3;
  const wall = pile.on([-half, 0, mid], [0, Math.PI / 2, 0]);
  const cols = 6, rows = 6, low = 0.96, high = 2.78, D = 0.36;
  for (let b = 0; b < 3; b += 1) {
    const x0 = -long / 2 + b * w, bay = wall.on([x0 + w / 2, 0, 0]);
    chest(bay, at, w - 0.03, 0.88, 0.54, 7, b + 1);
    const cw = (w - 0.12) / cols, ch = (high - low) / rows;
    for (let i = 0; i <= cols; i += 1) bay.put(f.walnut, slab(i % cols ? 0.02 : 0.05, high - low, D + (i % cols ? 0 : 0.02), 0.006), [(-cols / 2 + i) * cw, (low + high) / 2, 0], [0, 0, 0], 1, i % cols ? '#D8C4B6' : '#EEDCCC');
    for (let j = 0; j <= rows; j += 1) bay.put(f.walnut, slab(w - 0.08, 0.02, D - 0.004, 0.006, 1, true), [0, low + j * ch, 0], [0, 0, 0], 1, '#D8C4B6');
    for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
      const k = b * 97 + i * 13 + j * 31, cx = (-cols / 2 + i + 0.5) * cw, cy = low + j * ch + 0.012;
      const kind = hash(k * 1.3);
      if (kind < 0.07) continue;
      if (kind < 0.13) { for (let q = 0; q < 3; q += 1) bay.put(own.spines, book(0.23, 0.045, 0.2, 0), [cx + (hash(k + q) - 0.5) * 0.01, cy + q * 0.047, D - 0.05 - hash(k * 3 + q) * 0.03], [0, 0, 0], 1, ['#9A5040', '#6078A0', '#90804A'][q]); continue; }
      if (kind < 0.19) { bay.put(f.brass, turned([[0.052, -0.12], [0.052, 0], [0.058, 0.004], [0.056, 0.024], [0, 0.034]], 9), [cx, cy + 0.06, D - 0.02], [Math.PI / 2, 0, 0]); continue; }
      // Rolls lie as they were thrown in: two or three on the board, others in the hollows between.
      const big = 0.034 + hash(k * 2.7) * 0.018, across = Math.max(2, Math.floor((cw - 0.03) / (big * 2.05))), count = Math.min(5, 1 + Math.floor(hash(k * 5.1) * 4.7));
      for (let q = 0; q < count; q += 1) {
        const up = q >= across ? 1 : 0, r = big * (0.84 + hash(k + q * 7) * 0.16), nth = up ? q - across + 0.5 : q;
        if (up && nth > across - 1) break;
        bay.put(own.rolls, roll(r, 0.2, Math.floor(hash(k * 3 + q * 11) * 8), 8), [cx + (nth - (across - 1) / 2) * big * 2.05, cy + r + up * big * 1.72, D - 0.05 + (hash(k * 9 + q * 5) - 0.35) * 0.09], [(hash(k + q) - 0.5) * 0.06, (hash(k * 2 + q) - 0.5) * 0.12, 0], 1, new THREE.Color().setScalar(0.78 + hash(k + q * 3) * 0.3));
      }
    }
    soft.put(-half + 0.3, mid - (x0 + w / 2), 0.95, w + 0.2);
  }
  // On the ledge: a brass-bound chart tube, a sheaf half unrolled, a box compass.
  wall.put(own.rolls, roll(0.045, 0.7, 3, 10), [-1.6, 0.965, 0.46], [0, Math.PI / 2 + 0.1, 0]);
  wall.put(own.rolls, roll(0.036, 0.6, 4, 10), [0.2, 0.955, 0.47], [0, Math.PI / 2 - 0.08, 0]);
  wall.put(f.brass, turned([[0.05, 0], [0.05, 0.03], [0.045, 0.036], [0.04, 0.03]], 16), [1.5, 0.915, 0.46]);
  // The rail and its ladder.
  wall.put(f.brass, bar([-long / 2 + 0.1, 2.84, 0.46], [long / 2 - 0.1, 2.84, 0.46], 0.014, 7));
  for (const x of [-2.4, -0.9, 0.9, 2.4]) wall.put(f.brass, bar([x, 2.84, 0.05], [x, 2.84, 0.46], 0.009, 5));
  const ladder = wall.on([-0.55, 0, 0]);
  const foot = [0.05, 1.06], top = [2.84, 0.5];
  const lie = (y) => foot[1] + ((y - foot[0]) / (top[0] - foot[0])) * (top[1] - foot[1]);
  for (const s of [-1, 1]) {
    const lean = Math.atan2(top[1] - foot[1], top[0] - foot[0]), tallness = Math.hypot(top[0] - foot[0], top[1] - foot[1]);
    ladder.put(f.walnut, slab(0.036, tallness, 0.07, 0.01), [s * 0.22, (foot[0] + top[0]) / 2, lie((foot[0] + top[0]) / 2) - 0.035], [lean, 0, 0], 1, '#FFE8D4');
    ladder.put(f.walnut, slab(0.036, tallness, 0.001, 0.0005), [s * 0.22, (foot[0] + top[0]) / 2, lie((foot[0] + top[0]) / 2) - 0.034], [Math.PI + lean, 0, Math.PI], 1, '#C8B0A0');
    ladder.put(f.brass, hoop(0.032, 0.009, 10, 4), [s * 0.22, 0.045, foot[1] + 0.015], [0, Math.PI / 2, 0]);
    ladder.put(f.brass, hoop(0.03, 0.008, 10, 3), [s * 0.22, 2.84, 0.46], [0, Math.PI / 2, 0]);
  }
  for (let k = 0; k < 9; k += 1) { const y = 0.3 + k * 0.28; ladder.put(f.walnut, slab(0.42, 0.024, 0.075, 0.006, 1, true), [0, y, lie(y) - 0.04], [0, 0, 0], 1, '#FFE0C4'); }
}

// A frame of gilt round a picture w by h: a deep bevelled moulding and a thin bright slip.
function framed(place, f, picture, w, h, wide = 0.07, tint = '#FFFFFF') {
  place.put(picture, new THREE.PlaneGeometry(w, h), [0, 0, 0.02]);
  for (const s of [-1, 1]) {
    place.put(f.brass, slab(w + wide * 2, wide, 0.05, 0.022, 1, true), [0, s * (h / 2 + wide / 2), 0], [0, 0, 0], 1, tint);
    place.put(f.brass, slab(wide, h + 0.02, 0.05, 0.022), [s * (w / 2 + wide / 2), 0, 0], [0, 0, 0], 1, tint);
  }
}
// A brass picture lamp over it.
function overLamp(place, f, bulb, y, wide) {
  for (const s of wide > 1 ? [-1, 1] : [0]) place.put(f.brass, bent([[s * wide * 0.3, y, 0.01], [s * wide * 0.3, y + 0.1, 0.1], [s * wide * 0.3, y + 0.07, 0.24]], 0.007, 6, 4));
  place.put(f.brass, turned([[0.0, -wide / 2], [0.028, -wide / 2 + 0.005], [0.028, wide / 2 - 0.005], [0, wide / 2]], 10, -0.7, 4.1), [0, y + 0.06, 0.24], [0, 0, Math.PI / 2]);
  place.put(bulb, bar([-wide / 2 + 0.02, y + 0.05, 0.24], [wide / 2 - 0.02, y + 0.05, 0.24], 0.01, 5));
}

// The back wall: the great map, a low chest under it, and a tower of atlases either side.
function mapWall(at) {
  const { pile, f, own, light, half, deep, soft } = at;
  const wall = pile.on([0, 0, -deep]);
  const map = light(std('#FFFFFF', { rough: 0.55, flat: false, emissive: '#140F08' }));
  map.map = canvasTex(1536, 992, (pen, w, h) => greatMap(pen, w, h));
  framed(wall.on([0, 1.86, 0.02]), f, map, 2.5, 1.615, 0.11);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) wall.put(f.brass, turned([[0.07, 0], [0.06, 0.035], [0.03, 0.055], [0, 0.07]], 11), [x * 1.305, 1.86 + y * 0.862, 0.045], [Math.PI / 2, 0, 0]);
  overLamp(wall, f, own.bulb, 2.74, 1.5);
  chest(wall.on([0, 0, 0]), at, 2.72, 0.82, 0.37, 5, 9);
  soft.put(0, -deep + 0.3, 3, 0.95);
  for (const s of [-1, 1]) {
    const c = wall.on([s * 1.93, 0, 0]), W = 1.02;
    c.put(f.dark, slab(W, 0.7, 0.42, 0.012), [0, 0.35, 0]);
    for (const q of [-1, 1]) { c.put(f.walnut, slab(W / 2 - 0.05, 0.56, 0.018, 0.018), [q * W * 0.245, 0.38, 0.42], [0, 0, 0], 1, q > 0 ? '#EEDCCC' : '#D2C0B2'); c.put(f.brass, turned([[0.007, 0], [0.014, 0.022], [0, 0.034]], 7), [q * 0.045, 0.42, 0.436], [Math.PI / 2, 0, 0]); }
    c.put(f.walnut, board(W + 0.02, 0.46, 0.03, 0.01), [0, 0.73, 0.23]);
    for (const q of [-1, 1]) c.put(f.walnut, slab(0.05, 2.1, 0.34, 0.01), [q * (W / 2 - 0.025), 1.8, 0], [0, 0, 0], 1, '#EEDCCC');
    c.put(f.dark, slab(W, 2.1, 0.004, 0.001), [0, 1.8, 0], [0, 0, 0], 1, '#6A5A52');
    [0.73, 1.14, 1.53, 1.9, 2.26].forEach((y, k) => {
      if (k) c.put(f.walnut, board(W - 0.06, 0.32, 0.022, 0.007), [0, y, 0.17]);
      if (k === (s > 0 ? 2 : 3)) {
        // One shelf of instruments: a sextant's arc, a globe on its foot.
        c.put(f.brass, turned([[0.05, 0], [0.045, 0.012], [0.012, 0.03], [0.012, 0.07]], 12), [-0.2, y, 0.2]);
        c.put(own.plain, new THREE.SphereGeometry(0.085, 12, 9), [-0.2, y + 0.16, 0.2], [0, 0, 0], 1, s > 0 ? '#B86A3A' : '#5A86B0');
        c.put(f.brass, hoop(0.097, 0.004, 16, 3), [-0.2, y + 0.16, 0.2], [0, 0.6, 0.3]);
        c.put(f.brass, hoop(0.1, 0.007, 9, 3, Math.PI * 0.6), [0.16, y + 0.02, 0.2], [0, 0.3, 0.63]);
        for (const a of [0.7, 1.35, 2.0]) c.put(f.brass, bar([0.16, y + 0.14, 0.2], [0.16 + Math.cos(a) * 0.1, y + 0.02 + Math.sin(a) * 0.1, 0.2], 0.004, 4));
      } else shelve(c, own.spines, [-W / 2 + 0.07, W / 2 - 0.07], y, 0.31, (k === 4 ? 0.38 : 0.34), k * 3 + (s > 0 ? 20 : 3), 0.78 + hash(k + s) * 0.22);
    });
    soft.put(s * 1.93, -deep + 0.28, 1.2, 0.9);
  }
}

// The right wall: plan chests with the lamps and the orrery on them, and maps hung over.
function gallery(at) {
  const { pile, f, own, light, half, deep, soft } = at;
  const mid = -(FRONT + deep) / 2, long = deep - FRONT;
  const wall = pile.on([half, 0, mid], [0, -Math.PI / 2, 0]);
  for (let b = 0; b < 3; b += 1) { chest(wall.on([(-1 + b) * (long / 3), 0, 0]), at, long / 3 - 0.03, 0.88, 0.54, b === 1 ? 5 : 7, b + 21); soft.put(half - 0.3, mid + (-1 + b) * (long / 3), 0.95, long / 3 + 0.2); }
  const two = light(std('#FFFFFF', { rough: 0.5, flat: false, emissive: '#140F08' }));
  two.map = canvasTex(640, 512, (pen, w, h) => hemispheres(pen, w, h));
  const sheets = light(std('#FFFFFF', { rough: 0.5, flat: false, emissive: '#140F08' }));
  sheets.map = canvasTex(1024, 448, (pen, w, h) => folios(pen, w, h));
  const folio = (k, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setX(i, (k + uv.getX(i)) / 3); return g; };
  const hang = (x, y, k, w, h) => { const c = wall.on([x, y, 0], [0, 0, (hash(k * 3.3) - 0.5) * 0.012]); framed(c, f, k < 0 ? two : f.dark, w, h, 0.06, ['#FFFFFF', '#C8A890', '#F0E0D0', '#B89078'][(k + 4) % 4]); if (k >= 0) c.put(sheets, folio(k, w, h), [0, 0, 0.022]); };
  hang(0, 1.98, -1, 1.44, 1.15);
  overLamp(wall, f, own.bulb, 2.66, 0.7);
  hang(-1.32, 1.92, 0, 0.72, 0.945);
  hang(1.32, 1.92, 1, 0.72, 0.945);
  hang(2.2, 1.84, 2, 0.56, 0.735);
  // A walnut pilaster between the pictures and the corners.
  for (const x of [-2.6, 2.62]) wall.put(f.walnut, slab(0.14, 2.0, 0.05, 0.015), [x, 1.92, 0]);
  bankers(wall.on([-1.12, 0.915, 0.27], [0, 0.25, 0], 1.15), f.brass, own.glass, own.bulb);
  bankers(wall.on([1.5, 0.915, 0.26], [0, -0.3, 0], 1.15), f.brass, own.glass, own.bulb);
  // Books left lying, a chart held open by its own weights.
  for (let k = 0; k < 4; k += 1) wall.put(own.plain, slab(0.3 - k * 0.03, 0.22, 0.036, 0.004).rotateX(-Math.PI / 2), [-1.75, 0.915 + k * 0.037, 0.28], [0, hash(k * 5) * 0.5 - 0.2, 0], 1, ['#6A2A20', '#2A4468', '#4A5A30', '#7A5A2C'][k]);
  wall.put(own.rolls, roll(0.03, 0.42, 0, 9), [0.98, 0.945, 0.3], [0, 0.25, 0]);
  wall.put(own.rolls, roll(0.026, 0.42, 1, 9), [2.1, 0.942, 0.3], [0, -0.2, 0]);
  wall.put(own.rolls, roll(0.03, 0.4, 6, 9), [2.2, 0.945, 0.36], [0, 0.1, 0]);
}

// Either side of the door: a long roller chart let down from its brass case, and a glazed case.
function doorWall(at) {
  const { ctx, pile, f, own, light, half, soft } = at;
  const wall = pile.on([0, 0, -FRONT], [0, Math.PI, 0]);     // x runs the other way here
  const w = ctx.c.w, t = ctx.c.t;
  for (const s of [-1, 1]) wall.put(f.walnut, slab(0.15, t + 0.08, 0.06, 0.018), [s * (w / 2 + 0.075), (t + 0.08) / 2, 0]);
  wall.put(f.walnut, slab(w + 0.42, 0.17, 0.09, 0.03, 1, true), [0, t + 0.12, 0]);
  wall.put(f.brass, slab(0.46, 0.07, 0.01, 0.004), [0, t + 0.12, 0.09]);
  for (const s of [-1, 1]) wall.put(f.walnut, slab(half - w / 2 - 0.15, 0.86, 0.05, 0.02, 1), [s * (half + w / 2 + 0.15) / 2, 0.43, 0], [0, 0, 0], 1, '#D8C6BA');
  const strip = light(std('#FFFFFF', { rough: 0.6, flat: false, emissive: '#0C1018', side: THREE.DoubleSide }));
  strip.map = canvasTex(640, 640, (pen) => { pen.scale(640 / 768, 640 / 768); scroll(pen, 384, 768, 0); pen.translate(384, 0); scroll(pen, 384, 768, 1); });
  for (const s of [-1, 1]) {
    const c = wall.on([s * 1.6, 0, 0]);
    c.put(f.brass, turned([[0, -0.52], [0.03, -0.52], [0.045, -0.5], [0.045, 0.5], [0.03, 0.52], [0, 0.52]], 12), [0, 2.72, 0.09], [0, 0, Math.PI / 2]);
    const sheet = new THREE.PlaneGeometry(0.92, 1.64, 1, 10), p = sheet.attributes.position, uv = sheet.attributes.uv;
    for (let i = 0; i < p.count; i += 1) { p.setZ(i, 0.012 * Math.sin((p.getY(i) + s) * 3.1) + 0.02 * Math.max(0, -p.getY(i) - 0.55)); uv.setX(i, (uv.getX(i) + (s > 0 ? 1 : 0)) / 2); }
    sheet.computeVertexNormals();
    c.put(strip, sheet, [0, 1.88, 0.09]);
    c.put(f.walnut, turned([[0, -0.5], [0.016, -0.49], [0.02, -0.46], [0.02, 0.46], [0.016, 0.49], [0, 0.5]], 9), [0, 1.055, 0.095], [0, 0, Math.PI / 2]);
    c.put(f.brass, turned([[0, -0.02], [0.014, 0], [0.003, 0.14]], 6), [0, 0.9, 0.1]);
  }
}

///////////////
// The table, its chart and what hangs over it
///////////////

function table({ pile, f, own, soft, room, light, plain }) {
  const c = pile.on([TABLE[0], 0, TABLE[1]]);
  // A round rug of night blue, worn on the way in.
  const rug = light(std('#FFFFFF', { rough: 0.95, flat: false, emissive: '#04050C' }));
  rug.map = canvasTex(896, 896, (pen) => { pen.scale(0.875, 0.875); carpet(pen, 1024); });
  rug.bumpMap = rug.map;
  rug.bumpScale = 0.8;
  c.put(rug, new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), [0, FLOOR_UP + 0.006, 0]);
  soft.put(TABLE[0], TABLE[1], 2.5, 2.5);
  soft.put(TABLE[0], TABLE[1], 1.7, 1.7);
  // The rim, its apron, the baluster and four scrolled feet.
  c.put(f.walnut, turned([[0.74, 0.8], [0.8, 0.8], [0.81, 0.86], [0.87, 0.88], [0.88, 0.905], [0.86, 0.926], [0.79, 0.93]], 44));
  c.put(f.brass, turned([[0.79, 0.93], [0.785, 0.938], [0.745, 0.93]], 44));
  c.put(f.brass, turned([[0.806, 0.82], [0.826, 0.832], [0.812, 0.844]], 32));
  c.put(f.walnut, turned([[0.2, 0.06], [0.2, 0.12], [0.1, 0.18], [0.12, 0.26], [0.165, 0.36], [0.15, 0.46], [0.08, 0.57], [0.1, 0.64], [0.2, 0.74], [0.5, 0.8]], 20));
  for (const [r, y] of [[0.17, 0.36], [0.104, 0.645], [0.206, 0.09]]) c.put(f.brass, turned([[r - 0.012, y - 0.014], [r + 0.006, y], [r - 0.012, y + 0.014]], 22));
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + TAU / 8, leg = c.on([0, 0, 0], [0, a, 0]);
    leg.put(f.walnut, bent([[0, 0.12, 0.14], [0, 0.17, 0.28], [0, 0.12, 0.42], [0, 0.045, 0.52], [0, 0.05, 0.6]], 0.042, 8, 6));
    leg.put(f.brass, turned([[0.05, 0], [0.055, 0.03], [0.04, 0.066], [0, 0.082]], 8), [0, 0, 0.6]);
    leg.put(f.walnut, bent([[0, 0.66, 0.1], [0, 0.72, 0.3], [0, 0.8, 0.66]], 0.028, 4, 5));
  }
  // The chart: lit from under the glass, a sweep going round it, its worlds breathing.
  const chart = basic('#FFFFFF');
  chart.map = canvasTex(1024, 1024, (pen, w) => litChart(pen, w));
  const time = { value: 0 };
  chart.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.fragmentShader = 'uniform float time;\n' + shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  vec2 at = vMapUv - 0.5;\n  float turn = fract(atan(at.y, at.x) / 6.28318 + time * 0.035);\n  float r = length(at) * 2.0;\n  float sweep = pow(turn, 14.0) * smoothstep(1.0, 0.9, r) * smoothstep(0.05, 0.2, r);\n  float wave = exp(-pow((r - fract(time * 0.07) * 1.2) * 22.0, 2.0)) * 0.35;\n  diffuseColor.rgb *= 0.92 + 1.1 * sweep + wave;\n  diffuseColor.rgb += vec3(0.02, 0.11, 0.14) * sweep;');
  };
  chart.customProgramCacheKey = () => 'starcharts-chart';
  c.put(chart, new THREE.CircleGeometry(0.75, 56).rotateX(-Math.PI / 2), [0, 0.929, 0]);
  // Left on the glass: dividers, a reading glass, a weight, and somebody's banana.
  const g = c.on([0, 0.931, 0]);
  g.put(f.brass, bar([-0.42, 0.006, 0.4], [-0.28, 0.014, 0.52], 0.005, 6, 0.0015));
  g.put(f.brass, bar([-0.42, 0.006, 0.4], [-0.45, 0.014, 0.58], 0.005, 6, 0.0015));
  g.put(f.brass, turned([[0.011, 0], [0.013, 0.008], [0.006, 0.02], [0.008, 0.026], [0, 0.03]], 9), [-0.42, 0, 0.4]);
  g.put(f.brass, hoop(0.075, 0.007, 22, 4), [0.42, 0.009, 0.44], [Math.PI / 2, 0, 0]);
  g.put(f.walnut, turned([[0.007, 0.08], [0.013, 0.1], [0.011, 0.17], [0.015, 0.2], [0, 0.207]], 9), [0.42, 0.012, 0.44], [Math.PI / 2, 0, -0.7]);
  const peel = [];
  for (let k = 0; k <= 5; k += 1) { const a = -0.75 + (k / 5) * 1.5; peel.push([Math.sin(a) * 0.105, 0.02, 0.105 - Math.cos(a) * 0.105]); }
  const fruit = bent(peel, 0.0185, 12, 6), fp = fruit.attributes.position;
  const spine = new THREE.CatmullRomCurve3(peel.map((q) => new THREE.Vector3(...q)));
  for (let i = 0; i <= 12; i += 1) { const m = spine.getPointAt(i / 12), k = Math.min(1, 0.32 + 2.6 * Math.min(i / 12, 1 - i / 12)); for (let j = 0; j <= 6; j += 1) { const n = i * 7 + j; fp.setXYZ(n, m.x + (fp.getX(n) - m.x) * k, m.y + (fp.getY(n) - m.y) * k, m.z + (fp.getZ(n) - m.z) * k); } }
  fruit.computeVertexNormals();
  g.put(own.plain, fruit, [0.1, 0, 0.56], [0, 0.5, 0], 1, '#F2C22E');
  for (const s of [-1, 1]) g.put(own.plain, turned([[0.006, 0], [0.005, 0.012], [0, 0.014]], 6), [0.1 + s * 0.068, 0.02, 0.58 - s * 0.04], [0, 0, -s * 1.2], 1, '#4A3214');
  g.put(f.bronze, turned([[0.036, 0], [0.038, 0.01], [0.03, 0.02], [0.012, 0.028], [0.016, 0.042], [0, 0.052]], 14), [-0.58, 0, -0.2]);
  return (t) => { time.value = t; };
}

// The hung sky: brass hoops and a graduated horizon, and inside them stars at their own depths,
// joined into figures, with one small blue light finding its way among them.
function hungSky({ pile, room, f, light, plain, tall }) {
  const at = [TABLE[0], HUNG, TABLE[1]];
  pile.put(f.brass, turned([[0.012, HUNG + 0.57], [0.012, tall - 0.25], [0.04, tall - 0.22], [0.05, tall - 0.18], [0.12, tall - 0.13], [0.13, tall - 0.1]], 14), [at[0], 0, at[2]]);
  const cage = new THREE.Group();
  cage.position.set(...at);
  cage.rotation.z = 0.3;
  room.add(cage);
  const parts = stack(cage);
  const horizon = light(std('#FFFFFF', { rough: 0.3, metal: 0.6, flat: false, emissive: '#33260F', side: THREE.DoubleSide }));
  horizon.map = canvasTex(1024, 32, (pen, w, h) => { pen.fillStyle = '#D8B878'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#2A1808'; for (let k = 0; k < 180; k += 1) pen.fillRect((k / 180) * w, 0, 1.4, k % 5 ? 7 : 13); pen.font = '600 14px ' + SERIF; pen.textAlign = 'center'; for (let k = 0; k < 24; k += 1) pen.fillText(String(k), ((k + 0.5) / 24) * w, 27); });
  parts.put(horizon, dial(0.515, 0.563, 40), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  for (const [r, thick, turn] of [[0.66, 0.0075, [0, 0, 0]], [0.66, 0.0075, [0, Math.PI / 2, 0]], [0.655, 0.006, [Math.PI / 2 - 0.41, 0, 0]], [0.605, 0.005, [0.35, 0.8, 0]]]) parts.put(f.brass, hoop(r * 0.86, thick * 0.9, 32, 3), [0, 0, 0], turn);
  for (const y of [-1, 1]) parts.put(f.brass, turned([[0, -0.02], [0.024, 0], [0.012, 0.03], [0, 0.05]], 8), [0, y * 0.568, 0], [y > 0 ? 0 : Math.PI, 0, 0]);
  // Eleven figures scattered through the ball, each a short chain of stars.
  const spots = [], tint = [], size = [], line = basic('#6FC8F0', { opacity: 0.8 });
  const paint = [new THREE.Color('#FFFFFF'), new THREE.Color('#A8D8FF'), new THREE.Color('#FFD9A0'), new THREE.Color('#FFB078')];
  const put = (p, s, k) => { spots.push(...p.map((v) => v * 0.86)); const c = paint[Math.floor(hash(k * 3.9) * 4)]; tint.push(c.r, c.g, c.b); size.push(s); };
  for (let k = 0; k < 11; k += 1) {
    let p = [0, 1, 2].map((q) => (hash(k * 7 + q * 3) - 0.5) * 0.72);
    for (let j = 0; j < 7; j += 1) {
      put(p, 0.02 + hash(k * 5 + j) * 0.018, k * 11 + j);
      let next = p.map((v, q) => v + (hash(k * 31 + j * 17 + q * 5) - 0.5) * 0.36);
      const far = Math.hypot(...next);
      if (far > 0.52) next = next.map((v) => (v * 0.5) / far);
      if (j < 6) parts.put(line, bar(p.map((v) => v * 0.86), next.map((v) => v * 0.86), 0.0015, 3));
      p = next;
    }
  }
  for (let k = 0; k < (plain ? 120 : 280); k += 1) { const a = hash(k * 1.7) * TAU, z = hash(k * 2.9) * 2 - 1, r = 0.56 * Math.cbrt(hash(k * 4.1)), q = Math.sqrt(1 - z * z); put([Math.cos(a) * q * r, z * r, Math.sin(a) * q * r], 0.007 + 0.011 * hash(k * 5.3) ** 3, k + 500); }
  parts.done();
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  cloud.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  cloud.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const clock = { value: 0 };
  const lit = new THREE.ShaderMaterial({
    uniforms: { time: clock, tall: { value: 800 } },
    vertexShader: 'attribute float size; attribute vec3 color; uniform float time; uniform float tall; varying vec3 vTint; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = max(2.0, size * 1.6 * projectionMatrix[1][1] * tall / -p.z); vTint = color * (0.75 + 0.35 * sin(time * 1.7 + position.x * 40.0 + position.y * 23.0)); }',
    fragmentShader: 'varying vec3 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-r * r * 30.0) * 1.15 + 0.16 * exp(-r * 4.5) * (1.0 - r); if (a < 0.01 || r > 1.0) discard; gl_FragColor = vec4(mix(vTint, vec3(1.0), exp(-r * r * 40.0) * 0.7) * a, 1.0); #include <colorspace_fragment>\n }'.replace('; #include', ';\n#include'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false,
  });
  const points = new THREE.Points(cloud, lit);
  points.onBeforeRender = (renderer) => { lit.uniforms.tall.value = renderer.domElement?.height ?? 800; };
  cage.add(points);
  // The small blue light.
  const lost = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.027, 0.014), basic('#4A8CFF'));
  cage.add(lost);
  return (t) => {
    clock.value = t;
    cage.rotation.y = t * 0.045;
    const a = t * 0.13;
    lost.position.set(0.34 * Math.sin(a * 2.1), 0.22 * Math.sin(a * 1.3 + 1), 0.4 * Math.cos(a * 1.7));
    lost.rotation.y = t * 1.5;
  };
}

// The orrery on the right-hand chests: a lamp for a sun and six worlds on geared brass arms.
function orrery({ room, f, light, own, half, deep, pile }) {
  const at = [half - 0.33, 0.915, -(FRONT + deep) / 2 + 0.12];
  const base = pile.on(at);
  base.put(f.walnut, turned([[0.17, 0], [0.17, 0.02], [0.15, 0.032], [0.12, 0.04], [0.1, 0.06], [0, 0.062]], 22));
  base.put(f.brass, turned([[0.1, 0.06], [0.1, 0.072], [0.03, 0.08], [0.016, 0.1], [0.022, 0.12], [0.014, 0.14], [0.012, 0.34], [0.02, 0.36], [0.008, 0.38]], 16));
  base.put(basic('#FFD890'), new THREE.SphereGeometry(0.036, 12, 8), [0, 0.415, 0]);
  const arms = [];
  [[0.075, 0.009, '#A89880', 1.9], [0.115, 0.014, '#E0B070', 1.25], [0.155, 0.016, '#4A86C8', 0.9], [0.195, 0.012, '#C0562E', 0.62], [0.25, 0.034, '#D8A878', 0.3], [0.31, 0.027, '#E2CC98', 0.18]].forEach(([wide, size, tone, speed], k) => {
    const r = wide * 0.8, arm = new THREE.Group();
    arm.position.set(at[0], at[1] + 0.33 - k * 0.028, at[2]);
    room.add(arm);
    const p = stack(arm), up = 0.085 + k * 0.028;
    p.put(f.brass, turned([[0.014, -0.008], [0.021, 0], [0.014, 0.008]], 8));
    p.put(f.brass, bar([-0.05, 0, 0], [r, 0, 0], 0.0035, 5));
    p.put(f.brass, bar([r, 0, 0], [r, up - size, 0], 0.0028, 5));
    p.put(own.plain, new THREE.SphereGeometry(size, size > 0.02 ? 12 : 8, size > 0.02 ? 9 : 6), [r, up, 0], [0, 0, 0], 1, tone);
    if (k === 5) p.put(f.brass, turned([[size * 1.35, 0], [size * 2.1, 0.0008], [size * 1.35, 0.0016]], 22), [r, up, 0], [0.4, 0, 0.2]);
    if (k === 2) p.put(own.plain, new THREE.SphereGeometry(0.005, 6, 5), [r + 0.026, up + 0.008, 0], [0, 0, 0], 1, '#D8D8D8');
    p.done();
    arms.push([arm, speed, k * 1.9]);
  });
  return (t) => { for (const [arm, speed, from] of arms) arm.rotation.y = from + t * speed * 0.35; };
}

///////////////
// The drawing
///////////////

const INK = '#33200E';
function aged(pen, w, h, base = '#E2CD9E', seed = 1) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { const x = hash(k * 3 + seed) * w, y = hash(k * 5 + seed) * h, r = 20 + hash(k * 7) * w * 0.09; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 4 ? 'rgba(130,84,30,0.13)' : 'rgba(255,240,200,0.2)'); g.addColorStop(1, 'rgba(130,84,30,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  pen.strokeStyle = 'rgba(90,54,20,0.2)';
  pen.lineWidth = 2;
  for (const x of [w / 3, (w * 2) / 3]) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, h); pen.stroke(); }
}
const rings = (pen, x, y, list) => { for (const [r, wide] of list) { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); } };
const ticks = (pen, x, y, r0, r1, n, every, r2) => { pen.beginPath(); for (let k = 0; k < n; k += 1) { const a = (k / n) * TAU, q = k % every ? r1 : r2; pen.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0); pen.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } pen.stroke(); };

// The great map: the heavens as one wheel, the zodiac of another sky round it, the systems of four
// philosophers in its corners, everything lettered.
function greatMap(pen, w, h) {
  aged(pen, w, h);
  pen.strokeStyle = pen.fillStyle = INK;
  pen.lineWidth = 5; pen.strokeRect(16, 16, w - 32, h - 32);
  pen.lineWidth = 1.2; pen.strokeRect(26, 26, w - 52, h - 52); pen.strokeRect(44, 44, w - 88, h - 88);
  for (let k = 0; k < 120; k += 1) if (k % 2) { pen.fillRect(26 + (k / 120) * (w - 52), 29, (w - 52) / 120, 12); pen.fillRect(26 + (k / 120) * (w - 52), h - 41, (w - 52) / 120, 12); }
  for (let k = 0; k < 76; k += 1) if (k % 2) { pen.fillRect(29, 44 + (k / 76) * (h - 88), 12, (h - 88) / 76); pen.fillRect(w - 41, 44 + (k / 76) * (h - 88), 12, (h - 88) / 76); }
  const x = w / 2, y = h * 0.525, r = h * 0.405;
  const sea = pen.createRadialGradient(x, y, 0, x, y, r);
  sea.addColorStop(0, '#3A62A0'); sea.addColorStop(0.7, '#1E3C74'); sea.addColorStop(1, '#122650');
  pen.fillStyle = sea; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
  pen.fillStyle = 'rgba(206,146,60,0.75)'; pen.beginPath(); pen.arc(x, y, r * 1.1, 0, TAU); pen.arc(x, y, r, 0, TAU, true); pen.fill();
  pen.strokeStyle = INK;
  rings(pen, x, y, [[r * 1.1, 3], [r * 1.085, 1], [r * 1.045, 0.8], [r, 2.6]]);
  pen.lineWidth = 0.9; ticks(pen, x, y, r, r * 1.02, 360, 10, r * 1.045);
  pen.strokeStyle = '#E8C47C'; rings(pen, x, y, [[r * 0.985, 1.2], [r * 0.7, 1.6], [r * 0.36, 1.3], [r * 0.12, 1.3]]);
  pen.globalAlpha = 0.6; pen.lineWidth = 1;
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(x + Math.sin(a) * r * 0.12, y - Math.cos(a) * r * 0.12); pen.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); pen.stroke(); }
  pen.globalAlpha = 1;
  pen.strokeStyle = '#F07050'; pen.lineWidth = 2;                                      // the ecliptic, in red, with its own scale
  pen.beginPath(); pen.arc(x + r * 0.13, y - r * 0.09, r * 0.72, 0, TAU); pen.stroke();
  pen.lineWidth = 0.8; ticks(pen, x + r * 0.13, y - r * 0.09, r * 0.72, r * 0.735, 180, 5, r * 0.75);
  // The river of stars across it, stippled.
  pen.fillStyle = 'rgba(255,248,226,0.6)';
  for (let k = 0; k < 2600; k += 1) { const u = hash(k * 1.3) * 2 - 1, v = (hash(k * 2.7) + hash(k * 4.9) - 1) * 0.2 + 0.18 * Math.sin(u * 2.4), a = u * r * 0.98, b = v * r; const px = x + a * 0.83 - b * 0.55, py = y + a * 0.55 + b * 0.83; if (Math.hypot(px - x, py - y) < r * 0.98) pen.fillRect(px, py, 1.6, 1.6); }
  const outer = ['lion', 'bull', 'scorpion', 'fish', 'crab', 'eagle', 'whale', 'ship', 'swan', 'serpent', 'hare', 'bear'];
  const wash = ['#E0A078', '#C8CC98', '#EFCB80', '#D8DCD4'];
  outer.forEach((name, k) => { const a = (k / 12) * TAU; engrave(pen, name, x + Math.sin(a) * r * 0.835, y - Math.cos(a) * r * 0.835, r * 0.142, { ink: INK, gold: '#A02A14', wash: wash[k % 4], hatch: 0.7, fine: 1.2, turn: a + (k > 3 && k < 9 ? Math.PI : 0) }); });
  ['lyre', 'crown', 'goblet', 'eagle', 'hare', 'fish'].forEach((name, k) => { const a = (k / 6) * TAU + 0.3; engrave(pen, name, x + Math.sin(a) * r * 0.53, y - Math.cos(a) * r * 0.53, r * 0.125, { ink: INK, gold: '#A02A14', wash: wash[(k + 1) % 4], hatch: 0.7, fine: 1.2, turn: a * 0.15 }); });
  engrave(pen, 'box', x, y, r * 0.2, { ink: '#0C1A44', gold: '#FFE6A0', wash: '#5E8AD8', hatch: 0.6, fine: 1.4 });
  pen.fillStyle = '#FFE8B0';
  for (let k = 0; k < 300; k += 1) { const a = hash(k * 1.7) * TAU, q = Math.sqrt(hash(k * 3.1)) * r * 0.97; star(pen, x + Math.sin(a) * q, y - Math.cos(a) * q, 1.6 + 4.4 * hash(k * 7) ** 4, k % 3 ? 5 : 6, a); }
  ['LEO', 'TAVRVS', 'SCORPIVS', 'PISCES', 'CANCER', 'AQVILA', 'CETVS', 'ARGO', 'CYGNVS', 'SERPENS', 'LEPVS', 'VRSA'].forEach((word, k) => around(pen, word, x, y, r * 1.066, (k / 12) * TAU, '600 17px ' + SERIF, INK));
  for (let k = 0; k < 13; k += 1) { const a = (k / 13) * TAU + 0.16, q = [0.29, 0.66, 0.4][k % 3] * r; pen.fillStyle = '#FFF0CC'; pen.font = 'italic 600 13px ' + SERIF; pen.textAlign = 'left'; pen.fillText(['Alzarius', 'Skaro', 'Karn', 'Metebelis', 'Sontar', 'Traken', 'Logopolis', 'Vortis', 'Peladon', 'Mondas', 'Telos', 'Argolis', 'Clom'][k % 13] + ' ' + 'αβγδε'[k % 5], x + Math.sin(a) * q + 6, y - Math.cos(a) * q); }
  // The corners.
  [[0.135, 0.255], [0.865, 0.255], [0.135, 0.79], [0.865, 0.79]].forEach(([u, v], k) => {
    const cx = w * u, cy = h * v, q = h * 0.155;
    pen.fillStyle = 'rgba(255,240,205,0.5)'; pen.beginPath(); pen.arc(cx, cy, q, 0, TAU); pen.fill();
    pen.strokeStyle = pen.fillStyle = INK;
    rings(pen, cx, cy, [[q, 2.4], [q * 0.95, 0.8]]);
    pen.lineWidth = 0.8; ticks(pen, cx, cy, q * 0.95, q * 0.97, 120, 10, q);
    if (k === 0) { for (let j = 1; j < 8; j += 1) { rings(pen, cx, cy, [[q * j * 0.115, 0.9]]); const a = j * 2.3; pen.beginPath(); pen.arc(cx + Math.sin(a) * q * j * 0.115, cy + Math.cos(a) * q * j * 0.115, 3 + (j % 3) * 1.6, 0, TAU); pen.fill(); } star(pen, cx, cy, 15, 12); }
    if (k === 1) { for (let j = 0; j < 9; j += 1) { pen.beginPath(); pen.ellipse(cx, cy, q * 0.86, q * (0.08 + j * 0.095), j * 0.35, 0, TAU); pen.lineWidth = 0.8; pen.stroke(); } star(pen, cx, cy, 12, 8); }
    if (k === 2) { for (let j = 0; j < 4; j += 1) { const a = (j / 4) * TAU; pen.beginPath(); pen.arc(cx + Math.sin(a) * q * 0.46, cy - Math.cos(a) * q * 0.46, q * 0.34, 0, TAU); pen.stroke(); for (let m = 0; m < 9; m += 1) { pen.beginPath(); pen.arc(cx + Math.sin(a) * q * 0.46, cy - Math.cos(a) * q * 0.46, q * 0.3, -1 + m * 0.02, m * 0.32); pen.lineWidth = 0.6; pen.stroke(); } } pen.beginPath(); pen.arc(cx, cy, q * 0.1, 0, TAU); pen.fill(); }
    if (k === 3) { for (const [a, d, s] of [[0.4, 0.5, 0.27], [2.2, 0.55, 0.2], [3.7, 0.45, 0.33], [5.3, 0.6, 0.16], [1.3, 0.2, 0.15]]) { const ax = cx + Math.sin(a) * q * d, ay = cy - Math.cos(a) * q * d; rings(pen, ax, ay, [[q * s, 1.4], [q * s * 0.7, 0.8]]); pen.beginPath(); pen.arc(ax + q * s * 0.4, ay, q * s * 0.18, 0, TAU); pen.fill(); pen.beginPath(); pen.moveTo(ax, ay - q * s); pen.lineTo(cx + Math.sin(a) * q * 0.95, cy - Math.cos(a) * q * 0.95); pen.lineWidth = 0.9; pen.stroke(); } }
    pen.textAlign = 'center'; pen.font = 'italic 17px ' + SERIF;
    pen.fillText(['Systema primum', 'Orbitæ cometarum', 'De lunis', 'Scriptura antiqua'][k], cx, cy + q + 24);
    pen.globalAlpha = 0.75; pen.font = '11px ' + SERIF;
    for (let j = 0; j < 3; j += 1) pen.fillText(['quod errat inter stellas et numquam domum redit', 'omnia tempora simul præsentia sunt', 'malvs · lvpvs · malvs · lvpvs · malvs · lvpvs'][(j + k) % 3], cx, cy + q + 42 + j * 14);
    pen.globalAlpha = 1;
  });
  // The title on its ribbon.
  pen.fillStyle = '#EBD9AE'; pen.strokeStyle = INK; pen.lineWidth = 2;
  pen.beginPath(); pen.moveTo(w * 0.29, 56); pen.quadraticCurveTo(w / 2, 34, w * 0.71, 56); pen.lineTo(w * 0.73, 78); pen.lineTo(w * 0.71, 104); pen.quadraticCurveTo(w / 2, 80, w * 0.29, 104); pen.lineTo(w * 0.27, 78); pen.closePath(); pen.fill(); pen.stroke();
  pen.fillStyle = INK; pen.textAlign = 'center'; pen.font = '700 34px ' + SERIF;
  pen.fillText('TABVLA  STELLARVM  OMNIVM  TEMPORVM', w / 2, 84);
}

// Three single sheets: a figure each on its grid, with a name and a scale.
function folios(pen, w, h) {
  const W = w / 3;
  [['swan', 'Cygnvs', '#D8E0DC'], ['whale', 'Cetvs', '#E8D2A0'], ['scorpion', 'Scorpivs', '#E2D4B4']].forEach(([name, word, base], k) => {
    pen.save();
    pen.beginPath(); pen.rect(k * W, 0, W, h); pen.clip();
    pen.translate(k * W, 0);
    aged(pen, W, h, base, k * 9 + 2);
    pen.strokeStyle = pen.fillStyle = INK;
    pen.lineWidth = 2.5; pen.strokeRect(14, 14, W - 28, h - 28); pen.lineWidth = 0.8; pen.strokeRect(20, 20, W - 40, h - 40);
    pen.save(); pen.beginPath(); pen.rect(20, 20, W - 40, h - 84); pen.clip();
    pen.globalAlpha = 0.45;
    for (let j = 0; j < 8; j += 1) { rings(pen, W * (k === 1 ? 1.2 : -0.1), -90, [[150 + j * 66, 0.9]]); pen.beginPath(); pen.moveTo(W * (k === 1 ? 1.2 : -0.1), -90); pen.lineTo((j / 7) * W * 2 - W * 0.4, h + 60); pen.stroke(); }
    pen.globalAlpha = 1;
    engrave(pen, name, W / 2, h * 0.45, W * 0.37, { ink: INK, gold: '#8A1E10', wash: ['rgba(60,100,150,0.3)', 'rgba(50,110,110,0.3)', 'rgba(180,70,40,0.3)'][k], hatch: 0.65, join: true, turn: [0.3, -0.12, 0.1][k] });
    for (let j = 0; j < 60; j += 1) star(pen, 24 + hash(j * 3 + k) * (W - 48), 24 + hash(j * 7 + k) * (h - 100), 1.5 + 3.5 * hash(j * 5 + k) ** 4, 5);
    pen.restore();
    pen.beginPath(); pen.moveTo(20, h - 64); pen.lineTo(W - 20, h - 64); pen.stroke();
    pen.textAlign = 'center'; pen.font = '700 24px ' + SERIF; pen.fillText(word, W / 2, h - 38);
    for (let j = 0; j < 20; j += 1) if (j % 2) pen.fillRect(W * 0.2 + (j / 20) * W * 0.6, h - 31, (W * 0.6) / 20, 4);
    pen.restore();
  });
}

// The roller charts by the door: a night-blue strip of sky with a white grid, spectra and tables.
function scroll(pen, w, h, which) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  for (const [q, tone] of which ? [[0, '#3A1830'], [0.5, '#5A2444'], [1, '#2C1226']] : [[0, '#16326A'], [0.5, '#1E4484'], [1, '#122A5C']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = pen.fillStyle = '#E4ECF4';
  pen.lineWidth = 2.5; pen.strokeRect(12, 12, w - 24, h - 24);
  pen.globalAlpha = 0.35; pen.lineWidth = 0.8;
  for (let k = 1; k < 12; k += 1) { pen.beginPath(); pen.moveTo(12, 12 + k * ((h - 24) / 12)); pen.lineTo(w - 12, 12 + k * ((h - 24) / 12)); pen.stroke(); }
  for (let k = 1; k < 6; k += 1) { pen.beginPath(); pen.moveTo(12 + k * ((w - 24) / 6), 12); pen.lineTo(12 + k * ((w - 24) / 6), h - 12); pen.stroke(); }
  pen.globalAlpha = 1;
  const x = w / 2, y = h * 0.27;
  rings(pen, x, y, [[128, 2], [120, 0.8], [78, 1], [30, 1]]);
  ticks(pen, x, y, 120, 124, 120, 10, 128);
  engrave(pen, which ? 'serpent' : 'ship', x, y, 74, { ink: '#E4ECF4', gold: '#FFD98A', wash: 'rgba(220,235,250,0.14)', hatch: 0.3, join: true, fine: 1.2 });
  for (let k = 0; k < 150; k += 1) star(pen, 16 + hash(k * 3) * (w - 32), 16 + hash(k * 7) * (h - 32), 1.2 + 4 * hash(k * 5) ** 5, 5);
  if (which) {
    // A moon's faces through its month.
    for (let k = 0; k < 12; k += 1) {
      const mx = 66 + (k % 4) * ((w - 132) / 3), my = h * 0.565 + Math.floor(k / 4) * 62, turn = Math.cos((k / 12) * TAU);
      pen.fillStyle = '#F2E4C8'; pen.beginPath(); pen.arc(mx, my, 23, 0, TAU); pen.fill();
      pen.fillStyle = '#1E0C1C'; pen.beginPath(); pen.arc(mx, my, 23, -Math.PI / 2, Math.PI / 2, k > 5); pen.ellipse(mx, my, Math.abs(turn) * 23, 23, 0, Math.PI / 2, -Math.PI / 2, (turn > 0) === (k > 5)); pen.fill();
      pen.strokeStyle = '#E4ECF4'; pen.lineWidth = 1.2; rings(pen, mx, my, [[23.5, 1.2]]);
    }
  } else for (let k = 0; k < 5; k += 1) {
    const yy = h * 0.52 + k * 32, bar1 = pen.createLinearGradient(40, 0, w - 40, 0);
    ['#5A2A9A', '#2A5AD0', '#2AA890', '#C8C040', '#D87A2A', '#A82A20'].forEach((tone, j) => bar1.addColorStop(j / 5, tone));
    pen.globalAlpha = 0.85; pen.fillStyle = bar1; pen.fillRect(40, yy, w - 80, 18); pen.globalAlpha = 1;
    pen.fillStyle = '#0A1430'; for (let j = 0; j < 16; j += 1) pen.fillRect(44 + hash(j * 3 + k * 17) * (w - 92), yy, 1 + hash(j + k) * 3, 18);
  }
  pen.fillStyle = '#E4ECF4';
  pen.font = '600 20px ' + SERIF; pen.textAlign = 'center'; pen.fillText(which ? 'LVNATIONES' : 'SPECTRA', x, h * 0.505);
  for (let k = 0; k < (which ? 10 : 13); k += 1) { let q = 40; while (q < w - 60) { const long = 8 + hash(k * 9 + q) * 30; pen.globalAlpha = 0.7; pen.fillRect(q, h * (which ? 0.8 : 0.76) + k * 11, Math.min(long, w - 40 - q), 2); q += long + 8; } }
  pen.globalAlpha = 1;
}

// The rug: rings of figures in gold and ivory on night blue, a border of stars.
function carpet(pen, w) {
  const c = w / 2;
  pen.fillStyle = '#0E1836'; pen.fillRect(0, 0, w, w);
  const band = (r0, r1, tone) => { pen.fillStyle = tone; pen.beginPath(); pen.arc(c, c, c * r1, 0, TAU); pen.arc(c, c, c * r0, 0, TAU, true); pen.fill(); };
  band(0.93, 1, '#6A2A24'); band(0.8, 0.93, '#1C3A66'); band(0.55, 0.8, '#101E48'); band(0, 0.55, '#5A2420');
  pen.strokeStyle = '#D0A45C';
  rings(pen, c, c, [[c * 0.985, 5], [c * 0.93, 4], [c * 0.8, 4], [c * 0.55, 4], [c * 0.53, 1.5], [c * 0.82, 1.5]]);
  pen.fillStyle = '#D8B878';
  for (let k = 0; k < 40; k += 1) { const a = (k / 40) * TAU; if (k % 2) star(pen, c + Math.sin(a) * c * 0.865, c - Math.cos(a) * c * 0.865, 19, 8, a); else { pen.beginPath(); pen.arc(c + Math.sin(a) * c * 0.865, c - Math.cos(a) * c * 0.865, 7, 0, TAU); pen.fill(); } }
  for (let k = 0; k < 90; k += 1) { const a = (k / 90) * TAU; pen.fillRect(c + Math.sin(a) * c * 0.957 - 3, c - Math.cos(a) * c * 0.957 - 3, 6, 6); }
  ['fish', 'swan', 'crab', 'eagle', 'hare', 'scorpion', 'whale', 'lion', 'ship', 'bull'].forEach((name, k) => { const a = (k / 10) * TAU; engrave(pen, name, c + Math.sin(a) * c * 0.675, c - Math.cos(a) * c * 0.675, c * 0.115, { turn: a, ink: '#E0B868', gold: '#F4E4BC', wash: 'rgba(224,184,104,0.2)', hatch: 0.4, fine: 1.6 }); });
  // The weave, and years of feet.
  for (let k = 0; k < w; k += 3) { pen.fillStyle = k % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,240,210,0.05)'; pen.fillRect(0, k, w, 1.5); pen.fillRect(k, 0, 1, w); }
  for (let k = 0; k < 60; k += 1) { const a = hash(k) * TAU, r = (0.6 + hash(k * 3) * 0.4) * c, q = 30 + hash(k * 7) * 90, x = c + Math.sin(a) * r, y = c - Math.cos(a) * r, g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, k % 2 ? 'rgba(190,170,140,0.1)' : 'rgba(6,4,8,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, q * 2, q * 2); }
}

// The lit chart: a deep blue-green glass with everything on it in light, twenty-seven worlds hung in
// its middle in one pattern.
function litChart(pen, w) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#1C7C96'); g.addColorStop(0.35, '#0E4C6C'); g.addColorStop(0.8, '#082C4C'); g.addColorStop(1, '#0C4660');
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 240; k += 1) { const a = hash(k * 1.7) * TAU, r = Math.sqrt(hash(k * 2.3)) * c, q = 16 + hash(k * 5) * 70, x = c + Math.sin(a) * r, y = c + Math.cos(a) * r, s = pen.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, ['rgba(60,190,220,0.12)', 'rgba(150,90,220,0.12)', 'rgba(4,14,34,0.22)'][k % 3]); s.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = s; pen.fillRect(x - q, y - q, q * 2, q * 2); }
  const lit = '#A8F0FF';
  pen.strokeStyle = pen.fillStyle = lit;
  pen.shadowColor = '#3AC8F0'; pen.shadowBlur = 7;
  rings(pen, c, c, [[c * 0.985, 4], [c * 0.93, 1.4], [c * 0.72, 1.4], [c * 0.46, 1.4]]);
  pen.lineWidth = 1.2; ticks(pen, c, c, c * 0.93, c * 0.945, 360, 10, c * 0.97);
  pen.shadowBlur = 0;
  pen.globalAlpha = 0.35;
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.46, c - Math.cos(a) * c * 0.46); pen.lineTo(c + Math.sin(a) * c * 0.93, c - Math.cos(a) * c * 0.93); pen.stroke(); }
  pen.globalAlpha = 1;
  for (let k = 0; k < 24; k += 1) around(pen, String(k), c, c, c * 0.905, (k / 24) * TAU, '600 19px ' + SERIF, '#C8F6FF');
  ['swan', 'bear', 'crown', 'serpent', 'eagle', 'lyre', 'whale', 'ship', 'goblet', 'lion'].forEach((name, k) => { const a = (k / 10) * TAU; engrave(pen, name, c + Math.sin(a) * c * 0.585, c - Math.cos(a) * c * 0.585, c * 0.105, { turn: a, ink: '#7ADCF4', gold: '#FFFFFF', wash: 'rgba(120,220,255,0.12)', hatch: 0, join: true, fine: 1.3 }); });
  pen.fillStyle = '#FFFFFF';
  for (let k = 0; k < 420; k += 1) { const a = hash(k * 3.3) * TAU, r = Math.sqrt(hash(k * 7.1)) * c * 0.92; pen.globalAlpha = 0.4 + 0.6 * hash(k); star(pen, c + Math.sin(a) * r, c - Math.cos(a) * r, 1.2 + 3.6 * hash(k * 9) ** 4, 4); }
  pen.globalAlpha = 1;
  // The bright paths and the worlds.
  pen.strokeStyle = '#FFD890'; pen.lineWidth = 2; pen.shadowColor = '#FFB040'; pen.shadowBlur = 8;
  pen.beginPath(); pen.ellipse(c * 1.06, c * 0.94, c * 0.84, c * 0.55, 0.5, 0, TAU); pen.stroke();
  const tones = ['#FFC88A', '#8AD8FF', '#FF9A6A', '#C8FFD0', '#E0C0FF', '#FFF0C0'];
  for (let k = 0; k < 27; k += 1) {
    const ringNo = k === 0 ? 0 : k < 9 ? 1 : 2, n = ringNo === 1 ? 8 : 18, a = ringNo ? ((k - (ringNo === 1 ? 1 : 9)) / n) * TAU + ringNo * 0.3 : 0, r = ringNo * c * 0.19, s = (k === 0 ? 24 : 8 + hash(k * 3) * 9);
    const x = c + Math.sin(a) * r, y = c - Math.cos(a) * r * 0.92, q = pen.createRadialGradient(x - s * 0.35, y - s * 0.35, 0, x, y, s);
    q.addColorStop(0, '#FFFFFF'); q.addColorStop(0.4, tones[k % 6]); q.addColorStop(1, 'rgba(20,60,90,0.9)');
    pen.shadowColor = tones[k % 6]; pen.shadowBlur = 14;
    pen.fillStyle = q; pen.beginPath(); pen.arc(x, y, s, 0, TAU); pen.fill();
  }
  pen.shadowBlur = 0;
}
