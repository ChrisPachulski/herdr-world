// A turned wooden yo-yo at the foot of the stair, red and cream lacquer worn back to the maple, on a brass
// axle, its cotton string ending in a loop for a finger nobody has put there. It falls upward, sleeps in
// the air and climbs home; then goes once round the world; then walks the dog, which has something to say
// at the far end. It is a gravity gauge: on the ground it runs out dead straight, and under way it floats
// a little off the floor and its tricks curl to one side. One of the six segments passes for it.
import { THREE, mat, metals, lathe, put, group, shade, motes, clockwork, spring, sounds, canvasTex, tiled, cloud, disc, hash, mix, ease, bump, clamp, join, TAU } from './craft.js';
import { hide } from './segments.js';

const R = 0.0285;                                   // the yo-yo, rim to middle
const HOME = [-0.016, R, 0];                        // where it stands
const HELD = [0.04, 0.0009, 0.016];                 // the knot of the loop, on the floor
const LEAN = 0.52;                                  // how far it is turned, to show its string
const FAR = 0.4;                                    // how far the dog is walked
const OUT = 0.46;                                   // how much string it has

// A value led through [when, what, how] in turn.
function track(keys, T) {
  let k = 0;
  while (k < keys.length - 1 && T >= keys[k + 1][0]) k += 1;
  if (k === keys.length - 1) return keys[k][1];
  const [a, b] = [keys[k], keys[k + 1]];
  const p = clamp((T - a[0]) / (b[0] - a[0]));
  return mix(a[1], b[1], (b[2] ?? ease)(p));
}
const falling = (p) => p * p;
const steady = (p) => p;

// The lacquer as it was painted on the lathe, ring by ring, and where thumbs have been through it.
function lacquer() {
  return canvasTex(512, 640, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#C08A4E';
    pen.fillRect(0, 0, w, w);
    for (let k = 0; k < 150; k += 1) {
      pen.strokeStyle = 'rgba(92,52,20,' + (0.08 + 0.22 * hash(k)) + ')';
      pen.lineWidth = 0.6 + 1.6 * hash(k * 3.3);
      const y = (k / 150) * w;
      pen.beginPath();
      pen.moveTo(0, y);
      pen.bezierCurveTo(w * 0.3, y + 16 * (hash(k * 0.2) - 0.5), w * 0.7, y - 16 * (hash(k * 0.3) - 0.5), w, y);
      pen.stroke();
    }
    const band = (a, b, ink) => { pen.strokeStyle = ink; pen.lineWidth = (b - a) * c; pen.beginPath(); pen.arc(c, c, ((a + b) / 2) * c, 0, TAU); pen.stroke(); };
    band(0.84, 1.02, '#7E0F0B');
    band(0.56, 0.84, '#EAD9B0');
    band(0, 0.56, '#7E0F0B');
    band(0.825, 0.845, '#C9963C');
    band(0.55, 0.57, '#C9963C');
    band(0.36, 0.375, '#E2C07A');
    // Its motto, in red-brown round the cream.
    pen.fillStyle = '#6E2A12';
    pen.font = '700 40px Georgia, serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const words = 'UP IS ONLY A HABIT * ';
    for (let k = 0; k < words.length; k += 1) {
      pen.save();
      pen.translate(c, c);
      pen.rotate(((k - 8.5) / words.length) * TAU);
      if (words[k] === '*') { pen.beginPath(); for (let n = 0; n < 10; n += 1) { const a = (n * TAU) / 10; const r = n % 2 ? 6 : 15; pen.lineTo(Math.sin(a) * r, -0.697 * c - Math.cos(a) * r); } pen.fill(); }
      else pen.fillText(words[k], 0, -0.697 * c);
      pen.restore();
    }
    // The turning marks, the grime, and the chips along every edge.
    for (let k = 0; k < 60; k += 1) band(0.02 + k / 62, 0.024 + k / 62, 'rgba(50,14,4,' + 0.1 * hash(k * 2.1) + ')');
    cloud(pen, w, w, 34, 'rgba(60,30,10,', 0.16, 5);
    for (let k = 0; k < 230; k += 1) {
      const edge = [0.965, 0.965, 0.84, 0.56][k % 4];
      const a = hash(k * 1.7) * TAU;
      const r = (edge + 0.028 * (hash(k * 5.1) - 0.5)) * c;
      pen.fillStyle = hash(k * 9.1) > 0.3 ? 'rgba(196,146,88,0.9)' : 'rgba(120,74,36,0.8)';
      disc(pen, c + Math.cos(a) * r, c + Math.sin(a) * r, 0.8 + 3.4 * hash(k * 7.3) ** 3);
    }
    // The rim, laid out flat below the face: twice about it, red, rubbed to the wood where it has rolled.
    pen.fillStyle = '#7E0F0B';
    pen.fillRect(0, w, w, 128);
    const mark = (x, y, a, b, ink) => { pen.fillStyle = ink; for (const o of x < a ? [0, w] : x > w - a ? [-w, 0] : [0]) { pen.beginPath(); pen.ellipse(x + o, w + y, a, b, 0, 0, TAU); pen.fill(); } };
    for (let k = 0; k < 40; k += 1) mark(hash(k * 3.7) * w, 12 + hash(k * 1.9) * 104, 14 + 40 * hash(k * 5.3), 5 + 9 * hash(k * 2.9), 'rgba(40,6,4,' + 0.16 * hash(k * 7.7) + ')');
    for (let k = 0; k < 520; k += 1) {
      const home = hash((k % 9) * 13.1) * w;
      const [x, y] = [home + (hash(k * 1.3) - 0.5) * (hash(k * 2.7) * 190), 68 + (hash(k * 4.1) + hash(k * 6.3) - 1) * 40];
      const tone = hash(k * 8.9);
      mark(x, y, 0.5 + 5 * hash(k * 3.1) ** 3, 0.7 + 2.6 * hash(k * 5.9) ** 3, tone > 0.35 ? 'rgba(196,146,88,' + (0.35 + 0.6 * hash(k * 9.7)) + ')' : 'rgba(112,62,28,0.6)');
    }
    for (let k = 0; k < 60; k += 1) mark(hash(k * 2.3) * w, k % 2 ? 122 : 8 + 3 * hash(k), 1 + 5 * hash(k * 4.7), 1 + 2 * hash(k * 6.1), 'rgba(196,146,88,0.85)');
  });
}

// One half, turned: flat within, full at the rim, a step, a dish and a button. Its face toward +z.
function half() {
  const within = lathe([[0.003, 0.0016], [0.0235, 0.0016]], 48, 2);
  const rim = lathe([[0.0235, 0.0016], [0.0268, 0.0024], [0.0283, 0.0052], [R, 0.008], [0.0276, 0.0118], [0.0246, 0.0148]], 48, 2);
  const face = lathe([[0.0246, 0.0148], [0.0238, 0.0144, 1], [0.021, 0.0158], [0.0164, 0.0164, 1], [0.0158, 0.0157, 1], [0.0125, 0.0146], [0.0056, 0.0154], [0.003, 0.0156]], 48, 2);
  for (const g of [within, rim, face]) {
    g.rotateX(Math.PI / 2);
    const [at, uv] = [g.attributes.position, g.attributes.uv];
    for (let k = 0; k < at.count; k += 1) {
      if (g === rim) uv.setXY(k, uv.getX(k) * 2, (122 - ((at.getZ(k) - 0.0016) / 0.0132) * 116) / 640);
      else uv.setXY(k, 0.5 + at.getX(k) / R / 2.02, (384 + (at.getY(k) / R / 2.02) * 512) / 640);
    }
  }
  return join([within, rim, face]);
}

// The string: a soft tube laid anew along its curve every frame.
function cord(parent, material, n = 44, sides = 6, thick = 0.0007) {
  const g = new THREE.BufferGeometry();
  const count = (n + 1) * (sides + 1);
  const [at, normal, uv] = [3, 3, 2].map((size) => new THREE.BufferAttribute(new Float32Array(count * size), size));
  const index = [];
  for (let i = 0; i <= n; i += 1) for (let j = 0; j <= sides; j += 1) {
    uv.setXY(i * (sides + 1) + j, i * 0.9, j / sides);
    if (i < n && j < sides) { const a = i * (sides + 1) + j; const b = a + sides + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  g.setAttribute('position', at.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', normal.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', uv);
  g.setIndex(index);
  const mesh = put(parent, g, material);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const points = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  const [along, side, up, zed] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0.13, 0.05, 1).normalize()];
  return (place) => {
    points.forEach((p, i) => place(i / n, p));
    points.forEach((p, i) => {
      along.subVectors(points[Math.min(n, i + 1)], points[Math.max(0, i - 1)]).normalize();
      side.crossVectors(along, zed).normalize();
      up.crossVectors(side, along);
      for (let j = 0; j <= sides; j += 1) {
        const a = (j / sides) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [x, y, z] = [side.x * c + up.x * s, side.y * c + up.y * s, side.z * c + up.z * s];
        const k = i * (sides + 1) + j;
        normal.setXYZ(k, x, y, z);
        at.setXYZ(k, p.x + x * thick, p.y + y * thick, p.z + z * thick);
      }
    });
    at.needsUpdate = normal.needsUpdate = true;
  };
}

export default {
  id: 'yoyo',
  area: 'corridor',
  place: 'at the foot of the iron stair',
  line: 'A yo-yo. Up is only a habit',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.026, 0.016, 0.8, [HOME[0], 0]);
    const paint = mat('#FFFFFF', { map: tiled(lacquer()), rough: 0.24, shine: 1.15 });
    const cotton = mat('#FFFFFF', { rough: 0.95, shine: 1.2, map: tiled(canvasTex(64, 64, (pen, w) => {
      pen.fillStyle = '#DCCCA8';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = 'rgba(110,82,48,0.6)';
      pen.lineWidth = 9;
      for (const k of [-1, 0, 1]) { pen.beginPath(); pen.moveTo(k * w, 0); pen.lineTo((k + 1) * w, w); pen.stroke(); }
    })) });

    // The yo-yo: turned to its lean by the body, spinning on its axle in the wheel.
    const body = group(g, HOME);
    const wheel = group(body);
    put(wheel, half(), paint);
    put(wheel, half(), paint, [0, 0, 0], [0, Math.PI, 0]);
    const brass = metals.brass();
    put(wheel, new THREE.CylinderGeometry(0.0032, 0.0032, 0.031, 12).rotateX(Math.PI / 2), brass);
    for (const k of [1, -1]) {
      put(wheel, lathe([[0.0052, 0], [0.0054, 0.0006], [0.0046, 0.0014], [0.0026, 0.0021], [0, 0.0023]], 28, 2).rotateX((k * Math.PI) / 2), brass, [0, 0, k * 0.0151]);
      put(wheel, new THREE.BoxGeometry(0.0052, 0.0007, 0.0005), metals.iron(), [0, 0, k * 0.0172], [0, 0, 0.5]);
    }
    // The string wound on it, turn upon turn; it grows thin as the string runs out.
    const wound = put(wheel, new THREE.TorusGeometry(0.0105, 0.0055, 7, 30).scale(1, 1, 0.27), cotton);

    // The finger loop and its slip knot.
    const twisted = (g, n, m) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) * n, uv.getY(k) * m); return g; };
    const loop = group(g, HELD);
    put(loop, twisted(new THREE.TorusGeometry(0.0105, 0.0007, 6, 40), 34, 1).scale(0.86, 1.08, 1), cotton, [0, 0.0122, 0]);
    put(loop, new THREE.TorusGeometry(0.00085, 0.0007, 6, 12).scale(1, 1.5, 1), cotton, [0, 0.0008, 0]);
    const string = cord(g, cotton);
    const trail = motes(g, 110, '#FFB45A');
    const hidden = hide(2, g, [HOME[0] + 0.009, R, 0.016]);

    const afloat = spring(0, 2.4, 0.5);
    const rock = spring(0, 9, 0.12);
    let turn = 0;
    let clicks = 0;
    let doing = null;                               // the trick, and how far on it is in seconds
    let when = 0;
    const [at, knot, from, c1, c2, start, end] = Array.from({ length: 7 }, () => new THREE.Vector3());

    // Each trick says where all of it is at T seconds. f is how far it is from having any weight.
    const still = () => ({ x: HOME[0], y: HOME[1], z: 0, ax: HELD[0], ay: HELD[1], az: HELD[2], spin: 0, taut: 0, full: 1, lean: LEAN, stand: 0, bend: 0 });
    const tricks = [
      { long: 4.7, pose(T, f, o) {
        let h = track([[0.38, 0], [0.98, OUT, falling], [2.75, OUT], [3.55, 0, falling]], T);
        if (T > 0.98 && T < 2.75) h -= 0.035 * Math.exp(-4.5 * (T - 0.98)) * Math.abs(Math.sin(13 * (T - 0.98)));
        o.taut = track([[0.3, 0], [0.55, 1], [3.45, 1], [4.1, 0]], T);
        o.full = 1 - (h / OUT) * 0.72;
        o.bend = f * 1.9 * (h / OUT);
        const w = ease(clamp(h / 0.13));
        const by = o.bend > 0.01 ? [((1 - Math.cos(o.bend)) / o.bend) * h, (Math.sin(o.bend) / o.bend) * h] : [0, h];
        o.x = mix(HOME[0], HELD[0] + by[0], w);
        o.y = Math.max(R, mix(HOME[1], by[1], w));
        o.z = HELD[2] * w;
        o.y += 0.02 * bump((T - 3.55) / 0.3) + 0.007 * bump((T - 3.85) / 0.2);
        o.x -= 0.009 * bump(T / 0.42);
        o.spin = TAU * track([[0.38, 0], [0.98, 5, falling], [2.75, 19, steady], [3.55, 27, steady]], T) + (0.009 / R) * bump(T / 0.42) + 0.22 * bump((T - 3.85) / 0.75);
        o.lean = LEAN * track([[0.4, 1], [1.2, 0.5], [2.8, 0.5], [4.2, 1]], T);
      } },
      { long: 5, pose(T, f, o) {
        o.ax = track([[0, HELD[0]], [0.6, 0], [3.6, 0], [4.6, HELD[0]]], T);
        o.ay = track([[0, HELD[1]], [0.6, 0.31], [3.6, 0.31], [4.6, HELD[1]]], T);
        o.az = track([[0, HELD[2]], [0.6, 0], [3.6, 0], [4.6, HELD[2]]], T);
        o.stand = track([[0, 0], [0.5, 1], [3.7, 1], [4.6, 0]], T);
        const r = track([[0.3, 0.03], [0.95, 0.225], [3.3, 0.225], [4, 0.03]], T);
        let a = track([[0.8, 0], [1.4, -0.85], [2.6, TAU, (p) => mix(p, ease(p), 0.55)]], T);
        if (T > 2.6) a += 0.55 * Math.exp(-2.4 * (T - 2.6)) * Math.sin(6 * (T - 2.6));
        const w = track([[0.15, 0], [0.7, 1], [3.7, 1], [4.5, 0]], T);
        o.x = mix(HOME[0], o.ax + Math.sin(a) * r, w);
        o.y = Math.max(R, mix(HOME[1], o.ay - Math.cos(a) * r, w));
        o.z = Math.sin(a) * r * 0.75 * f * w;
        o.taut = track([[0.1, 0], [0.7, 1], [3.9, 1], [4.7, 0]], T);
        o.full = 1 - 0.7 * clamp((r - 0.03) / 0.195);
        o.spin = -TAU * track([[0.4, 0], [1, 5], [3.4, 24, steady], [4.4, 30]], T);
        o.lean = LEAN * (1 - w);
      } },
      { long: 6, pose(T, f, o) {
        const walk = track([[0.75, 0], [2.35, FAR], [3.45, FAR], [5, 0]], T);
        const lead = track([[0, HELD[0] - HOME[0]], [0.6, 0.07], [2.4, 0.09], [3.2, 0.05], [3.6, -0.08], [4.8, -0.05], [5.7, HELD[0] - HOME[0]]], T);
        const hop = bump((T - 2.5) / 0.26) + bump((T - 2.86) / 0.26);
        o.x = HOME[0] + walk;
        o.y = R + 0.022 * hop + 0.0012 * Math.abs(Math.sin(walk * 60)) * bump(walk / FAR);
        o.z = f * 0.12 * bump(walk / FAR);
        o.taut = track([[0.05, 0], [0.65, 1], [4.9, 1], [5.7, 0]], T);
        o.ax = o.x + lead;
        o.ay = track([[0.05, HELD[1]], [0.7, 0.24], [4.8, 0.24], [5.7, HELD[1]]], T) + 0.006 * Math.sin(walk * 45) * bump(walk / FAR);
        o.az = mix(HELD[2], o.z, o.taut);
        o.stand = o.taut;
        o.full = 1 - 0.5 * o.taut;
        o.spin = -walk / R - 0.3 * hop;
        o.lean = LEAN * (1 - o.taut) + 0.35 * bump((T - 2.4) / 0.9) * Math.sin(T * 17);
      } },
    ];
    const heard = [
      () => {
        sounds.air(500, { at: 0.38, to: 2400, len: 0.62, level: 0.05, attack: 0.4, q: 2 });
        sounds.struck(392, { at: 0.98, len: 0.7, level: 0.06, of: 'comb' });
        sounds.tone(147, { at: 1, len: 1.8, level: 0.04, wave: 'triangle', attack: 0.2, vib: [8, 3], band: 700 });
        sounds.click(2.75, 0.05, 1900);
        sounds.air(2200, { at: 2.75, to: 480, len: 0.82, level: 0.05, attack: 0.1, q: 2 });
        for (const [t, l] of [[3.56, 0.1], [3.85, 0.06], [4.05, 0.03]]) sounds.struck(310, { at: t, level: l, of: 'wood', len: 1 });
      },
      () => {
        sounds.air(600, { at: 0.35, to: 1500, len: 0.55, level: 0.03, q: 2 });
        sounds.tone(110, { at: 1.35, to: 247, len: 0.7, level: 0.05, wave: 'triangle', attack: 0.3, band: 900 });
        sounds.tone(247, { at: 1.95, to: 104, len: 0.9, level: 0.05, wave: 'triangle', attack: 0.15, band: 900 });
        sounds.air(320, { at: 1.4, to: 1300, len: 0.7, level: 0.07, attack: 0.3, q: 1.4 });
        sounds.air(1300, { at: 2, to: 300, len: 0.7, level: 0.06, attack: 0.1, q: 1.4 });
        sounds.struck(310, { at: 4.45, level: 0.07, of: 'wood', len: 1 });
      },
      () => {
        for (const t of [0.75, 3.45]) sounds.air(260, { at: t, to: 420, len: 1.55, level: 0.05, attack: 0.4, q: 1.5, kind: 'lowpass' });
        for (let k = 0; k < 9; k += 1) for (const t of [0.95, 3.65]) sounds.struck(240 + 30 * hash(k), { at: t + k * 0.14, level: 0.018, of: 'wood', len: 1 });
        for (const t of [2.5, 2.86]) { sounds.tone(420, { at: t, to: 190, len: 0.13, level: 0.09, wave: 'triangle', band: 1100, q: 4 }); sounds.air(700, { at: t, to: 350, len: 0.09, level: 0.05 }); sounds.struck(280, { at: t + 0.26, level: 0.05, of: 'wood', len: 1 }); }
      },
    ];
    const hints = ['It has seen up. Next, the world', 'Been round the world. Now it wants walking', 'It heard something at the far end'];

    return {
      group: g,
      line: () => (clicks ? hints[(clicks - 1) % 3] : 'A yo-yo. Up is only a habit'),
      click(part, ctx) {
        if (play.busy) return;
        if (hidden.click(ctx)) return;
        const k = clicks % 3;
        clicks += 1;
        doing = tricks[k];
        when = 0;
        heard[k]();
        play.go(tricks[k].long, (p) => { when = p * tricks[k].long; if (p === 1) { doing = null; ctx.say?.(hints[k]); } });
      },
      frame(t, dt, ctx) {
        const step = clamp(dt, 0, 0.1);
        play.tick(t);
        hidden.frame(t, dt, ctx);
        const loose = Boolean(ctx.orbit) || Boolean(ctx.phase && ctx.phase !== 'docked');
        afloat.to = loose ? 1 : 0;
        const f = clamp(afloat.tick(step), 0, 1.1);
        // Someone waiting on the owner sets it rocking where it stands.
        if (ctx.waiting && !doing && Math.floor(t / 4) !== Math.floor((t - step) / 4)) rock.push(2.2);
        const sway = rock.tick(step) * (doing ? 0 : 1);
        if (f > 0.02 && !doing) turn += step * 0.35 * f;
        // Home it faces as it did; for a trick it only has to have its groove in line with its string.
        const facing = doing && loose ? Math.PI : TAU;
        if (!loose || doing) turn += (Math.round(turn / facing) * facing - turn) * (1 - Math.exp(-step * (doing ? 6 : 3)));
        const o = still();
        doing?.pose(when, f, o);
        const lift = f * (0.042 + 0.006 * Math.sin(t * 0.9));
        at.set(o.x + sway * R, o.y + lift, o.z);
        body.position.copy(at);
        body.rotation.set(0.2 * f * Math.sin(t * 0.55), o.lean + turn, 0.14 * f * Math.sin(t * 0.7));
        wheel.rotation.z = o.spin - sway;
        const size = 0.42 + 0.58 * o.full;
        wound.scale.set(size, size, 1);
        knot.set(o.ax, o.ay + f * (0.016 + 0.004 * Math.sin(t * 1.1 + 1)) * (1 - o.stand), o.az);
        loop.position.copy(knot);
        loop.rotation.set((1 - o.stand) * (Math.PI / 2 - 0.35 * f), (1 - o.stand) * 1.0, o.stand * Math.atan2(at.x - knot.x, knot.y - at.y), 'YXZ');
        // From the knot to where it leaves the winding: straight when it pulls, in a lazy S when it does not.
        const side = body.rotation.y;
        const w = 0.013 * size * (1 - o.taut);
        from.set(at.x + Math.cos(side) * w, at.y, at.z - Math.sin(side) * w);
        const long = from.distanceTo(knot);
        start.subVectors(from, knot).normalize();
        end.copy(start);
        if (o.bend > 0.01) { start.set(0, 1, 0); end.set(Math.sin(o.bend), Math.cos(o.bend), 0); }
        const slack = 1 - o.taut;
        c1.copy(knot).addScaledVector(start, long / 3);
        c2.copy(from).addScaledVector(end, -long / 3);
        c1.x += (knot.x - 0.022 - c1.x) * slack; c1.y += (knot.y - c1.y) * slack; c1.z += (knot.z + 0.03 - c1.z) * slack;
        c2.x += (from.x + Math.cos(side) * 0.036 - c2.x) * slack; c2.y += (lift - 0.022 - c2.y) * slack; c2.z += (from.z - Math.sin(side) * 0.036 - c2.z) * slack;
        const hum = doing ? 0.0016 * o.taut * Math.sin(t * 90) : 0;
        string((u, p) => {
          const v = 1 - u;
          const [k0, k1, k2, k3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
          p.set(k0 * knot.x + k1 * c1.x + k2 * c2.x + k3 * from.x + hum * Math.sin(u * TAU), Math.max(0.0007, k0 * knot.y + k1 * c1.y + k2 * c2.y + k3 * from.y), k0 * knot.z + k1 * c1.z + k2 * c2.z + k3 * from.z);
        });
        // The great circle is drawn behind it, and fades.
        const round = doing === tricks[1] && when > 1.4 && when < 3.3;
        for (let k = 0; k < trail.n; k += 1) {
          const past = when - k * 0.0055;
          if (!round || past < 1.4 || past > 2.75) { trail.set(k, 0, 0, 0, 0, 0); continue; }
          const q = still();
          tricks[1].pose(past, f, q);
          trail.set(k, q.x, q.y + lift, q.z, 0.024 * (1 - 0.7 * k / trail.n), 0.2 * (1 - k / trail.n) ** 1.5);
        }
        trail.done();
        under.position.set(at.x, 0.0012, at.z);
        const high = clamp((at.y - R) / 0.2);
        under.scale.setScalar(1 + high * 0.9);
        under.material.opacity = 0.8 * (1 - 0.85 * ease(high));
      },
    };
  },
};
