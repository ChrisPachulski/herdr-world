// A jam biscuit on a blue and white saucer: two rounds of shortbread with a heart of jam. First it is held up
// like a detonator: the jam lights, a lamp comes on in each prick round it, quicker and quicker, and it stops one
// before the last (every other time the last one comes, and it is only the oven timer). Then a bite is taken; then
// the rest is eaten, and a fresh one comes up through the saucer in a curl of steam.
import { THREE, mat, lathe, put, group, shade, halo, motes, reliefOf, clockwork, spring, sounds, canvasTex, hash, mix, ease, bump, clamp, back, disc, TAU } from './craft.js';

const R = 0.0305;                                   // the biscuit
const SIDES = 96;
const PRICKS = 12;
const LIES = 0.0033;                                // how high it lies in the saucer
const HOLD = 0.064;                                 // and how high it is held

// The heart cut in the upper round, as a distance from its middle for every angle.
const HEART = (() => {
  const seen = Array.from({ length: 721 }, (_, k) => { const t = (k / 720) * TAU; return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.5]; });
  return Array.from({ length: SIDES }, (_, k) => {
    const a = (k / SIDES) * TAU;
    let [near, r] = [9, 0];
    for (const [x, y] of seen) { const d = Math.abs(Math.atan2(Math.sin(Math.atan2(x, -y) - a), Math.cos(Math.atan2(x, -y) - a))); if (d < near) { near = d; r = Math.hypot(x, y); } }
    return r * 0.00082;
  });
})();
// The bites: where each is centred on the biscuit, and how wide the mouth was; each meets the rim square.
const BITES = [[0.0258, -0.0269, 0.0214], [-0.042, 0.0086, 0.03], [0.0055, 0.0469, 0.036]];

// How far the biscuit reaches at an angle, and whether teeth made that edge.
function reach(k, bites) {
  const a = (k / SIDES) * TAU;
  const [x, z] = [Math.sin(a), Math.cos(a)];
  let r = R * (1 + 0.017 * Math.cos(a * 16) + 0.006 * Math.sin(a * 3 + 1) + 0.004 * (hash(k) - 0.5));
  let bitten = 0;
  for (let n = 0; n < bites; n += 1) {
    const [bx, bz, br] = BITES[n];
    const along = bx * x + bz * z;
    const under = br * br - (bx * bx + bz * bz - along * along);
    if (under <= 0 || along <= 0) continue;
    const hit = along - Math.sqrt(under);
    const round = Math.atan2(x * hit - bx, z * hit - bz);
    const edge = hit + 0.0015 * Math.abs(Math.sin(round * 4.5)) + 0.0007 * (hash(k * 3 + n) - 0.5);
    if (edge < r) { r = Math.max(0.0015, edge); bitten = 1; }
  }
  return [r, bitten];
}
// A thing swept round the middle: rows(k, r, bitten) gives each angle its [distance, height, colour] from the top out and under.
function swept(count, rows) {
  const g = new THREE.BufferGeometry();
  const [place, uv, ink] = [3, 2, 3].map((n) => new THREE.BufferAttribute(new Float32Array(SIDES * count * n), n));
  const index = [];
  for (let k = 0; k < SIDES; k += 1) for (let j = 0; j < count - 1; j += 1) {
    const [a, b, n] = [k * count + j, ((k + 1) % SIDES) * count + j, 1];
    index.push(a, a + n, b + n, a, b + n, b);
  }
  g.setIndex(index);
  g.setAttribute('position', place);
  g.setAttribute('uv', uv);
  g.setAttribute('color', ink);
  const bite = (bites) => {
    for (let k = 0; k < SIDES; k += 1) {
      const a = (k / SIDES) * TAU;
      rows(k, ...reach(k, bites)).forEach(([r, y, c], j) => {
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
        place.setXYZ(k * count + j, x, y, z);
        uv.setXY(k * count + j, x / 0.068 + 0.5, 0.5 - z / 0.068);
        ink.setXYZ(k * count + j, ...c);
      });
    }
    place.needsUpdate = uv.needsUpdate = ink.needsUpdate = true;
    g.computeVertexNormals();
  };
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.005, 0), 0.034);
  return { g, bite };
}
const BAKED = [1, 1, 1];
const BROWN = [0.86, 0.7, 0.52];
const CRUMB = [1.12, 1.12, 1.02];

// The saucer's upper face, for the crumbs to lie on.
const dish = (r) => (r > 0.0585 ? 0.0006 : r < 0.027 ? 0.0024 : 0.0024 + 0.0093 * clamp((r - 0.027) / 0.031) ** 1.35);

export default {
  id: 'biscuit',
  area: 'console',
  place: 'on the rail foot at the head of the pit steps',
  line: 'Stand back. I know how to use this',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    // Open in the middle, or from far off it would show through the thin of the saucer.
    shade(g, 0.05, 0.05, 0.7).geometry = new THREE.RingGeometry(0.041, 0.0725, 48, 1).rotateX(-Math.PI / 2);
    // The saucer: white glaze, a blue border of leaves with a small blue box between them.
    const ware = canvasTex(640, 640, (pen, w) => {
      const c = w / 2;
      const at = (r) => (r / 0.06) * c;
      pen.fillStyle = '#F1EFE6';
      pen.fillRect(0, 0, w, w);
      const blue = '#23479A';
      const line = (r, wide, ink = blue) => { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); pen.arc(c, c, at(r), 0, TAU); pen.stroke(); };
      line(0.0575, 9); line(0.0548, 2); line(0.0385, 2); line(0.0372, 5); line(0.0275, 1.5, 'rgba(35,71,154,0.5)');
      for (let k = 0; k < 12; k += 1) {
        pen.save();
        pen.translate(c, c);
        pen.rotate((k / 12) * TAU);
        pen.translate(0, -at(0.0466));
        pen.fillStyle = pen.strokeStyle = blue;
        if (k % 3 === 0) {
          pen.fillRect(-15, -25, 30, 50); pen.fillRect(-19, 23, 38, 6); pen.fillRect(-18, -29, 36, 7); pen.fillRect(-11, -34, 22, 6); pen.fillRect(-3, -40, 6, 7);
          pen.fillStyle = '#F1EFE6';
          for (const x of [-11, 2]) { pen.fillRect(x, -18, 9, 9); for (const y of [-5, 6, 16]) pen.fillRect(x, y, 9, 7); }
        } else {
          pen.lineWidth = 3;
          pen.beginPath(); pen.moveTo(-54, 12); pen.bezierCurveTo(-25, -30, 20, 34, 54, -10); pen.stroke();
          for (let n = 0; n < 7; n += 1) { const s = n % 2 ? 1 : -1; pen.beginPath(); pen.ellipse(-42 + n * 14, s * 14, 11, 4.6, s * 0.9, 0, TAU); pen.fill(); }
          disc(pen, 0, 0, 6);
        }
        pen.restore();
      }
      // Fine crazing in the glaze.
      pen.strokeStyle = 'rgba(120,96,60,0.13)';
      pen.lineWidth = 0.8;
      for (let k = 0; k < 60; k += 1) { let [x, y, a] = [hash(k) * w, hash(k * 2.3) * w, hash(k * 5.1) * TAU]; pen.beginPath(); pen.moveTo(x, y); for (let n = 0; n < 5; n += 1) { a += (hash(k * 7 + n) - 0.5) * 1.6; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pen.lineTo(x, y); } pen.stroke(); }
    });
    const plate = lathe([[0, 0.0011], [0.0255, 0.0011, 1], [0.0262, 0], [0.0288, 0], [0.0298, 0.0012, 1], [0.0568, 0.0102], [0.0585, 0.0114], [0.0582, 0.0124], [0.057, 0.0122], [0.046, 0.0076], [0.035, 0.0036], [0.027, 0.0024], [0, 0.0022]], 48, 2);
    const flat = (geo) => { const [p, uv] = [geo.attributes.position, geo.attributes.uv]; for (let k = 0; k < p.count; k += 1) uv.setXY(k, p.getX(k) / 0.12 + 0.5, 0.5 - p.getZ(k) / 0.12); return geo; };
    const saucer = group(g);
    put(saucer, flat(plate), mat('#FFFFFF', { map: ware, rough: 0.16, shine: 0.5 }));
    const under = shade(saucer, 0.0265, 0.0265, 0.6);
    under.position.y = 0.0027;
    // The biscuit, turning about the middle of its thickness.
    const hand = group(g, [0, LIES + 0.005, 0]);
    hand.rotation.order = 'YXZ';
    const cake = group(hand, [0, -0.005, 0]);
    const baked = canvasTex(512, 512, (pen, w) => {
      const c = w / 2;
      const s = w / 0.068;
      const heat = pen.createRadialGradient(c, c, 0, c, c, R * s);
      for (const [t, ink] of [[0, '#DDA658'], [0.6, '#DBA252'], [0.84, '#CB8A3C'], [1, '#A05C20']]) heat.addColorStop(t, ink);
      pen.fillStyle = heat;
      pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 1500; k += 1) { pen.fillStyle = hash(k * 1.7) > 0.45 ? 'rgba(255,236,190,' + 0.32 * hash(k * 2.1) + ')' : 'rgba(120,62,16,' + 0.34 * hash(k * 2.1) + ')'; disc(pen, hash(k) * w, hash(k * 3.3) * w, 0.6 + 2.6 * hash(k * 5.9) ** 3); }
      // A ring pressed in by the cutter, and the browned lip of the heart.
      for (const [r, ink, wide] of [[0.0272, 'rgba(110,58,16,0.5)', 3], [0.0267, 'rgba(255,238,196,0.5)', 2]]) { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); pen.arc(c, c, r * s, 0, TAU); pen.stroke(); }
      for (const [grow, ink, wide] of [[1.06, 'rgba(150,80,24,0.4)', 9], [1.18, 'rgba(255,236,190,0.3)', 3]]) { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); HEART.forEach((r, k) => { const a = (k / SIDES) * TAU; pen[k ? 'lineTo' : 'moveTo'](c + Math.sin(a) * r * grow * s, c + Math.cos(a) * r * grow * s); }); pen.closePath(); pen.stroke(); }
      for (let k = 0; k < PRICKS; k += 1) { const a = (k / PRICKS) * TAU; const [x, y] = [c + Math.sin(a) * 0.0222 * s, c + Math.cos(a) * 0.0222 * s]; pen.fillStyle = 'rgba(120,62,16,0.4)'; disc(pen, x, y, 12); pen.fillStyle = '#5A2C0C'; disc(pen, x, y, 8); }
    });
    // Open crumb, grains of sugar, the cutter's ring, and each prick with its lip.
    const grain = reliefOf(320, 320, (pen, w) => {
      const s = w / 0.068;
      pen.fillStyle = '#808080';
      pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 1500; k += 1) { pen.fillStyle = (hash(k * 1.7) > 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + (0.1 + 0.3 * hash(k * 2.1)) + ')'; disc(pen, hash(k * 1.1) * w, hash(k * 3.3) * w, 0.7 + 2.6 * hash(k * 5.9) ** 2); }
      pen.strokeStyle = 'rgba(0,0,0,0.75)';
      pen.lineWidth = 3;
      pen.beginPath(); pen.arc(w / 2, w / 2, 0.0268 * s, 0, TAU); pen.stroke();
      for (let k = 0; k < PRICKS; k += 1) { const a = (k / PRICKS) * TAU; const [x, y] = [w / 2 + Math.sin(a) * 0.0222 * s, w / 2 + Math.cos(a) * 0.0222 * s]; pen.fillStyle = '#C8C8C8'; disc(pen, x, y, 11); pen.fillStyle = '#000000'; disc(pen, x, y, 8); }
    }, 1.6);
    const dough = mat('#FFFFFF', { map: baked, rough: 0.95, shine: 0.62, relief: grain, deep: 0.8, tinted: true });
    const rough = (k, j) => 0.0005 * (hash(k * 13 + j * 5) - 0.5);
    const upper = swept(10, (k, o, teeth) => {
      const i = Math.min(HEART[k], o - 0.0002);
      const b = Math.min(teeth ? 0.0005 : 0.0017, (o - i) * 0.4);
      const side = teeth ? CRUMB : BROWN;
      const lift = (j) => 0.0102 + rough(3, j) * 0.4;
      return [[i, 0.006, BROWN], [i, 0.0092, BROWN], [i + b * 0.3, 0.0099, BAKED], [i + b, lift(1), BAKED], [mix(i + b, o - b, 0.5), lift(2) + 0.0002, BAKED], [o - b, lift(3) - 0.0001, BAKED], [o - b * 0.3, 0.0097, teeth ? CRUMB : BAKED], [o + teeth * rough(k, 4), 0.0088, side], [o + teeth * rough(k, 5), 0.0074, side], [o - b, 0.0059, side]];
    });
    const lower = swept(7, (k, o, teeth) => {
      const b = teeth ? 0.0004 : 0.0014;
      const side = teeth ? CRUMB : BROWN;
      return [[Math.max(0.001, o - 0.004), 0.0043, BROWN], [o - b, 0.0043, side], [o + teeth * rough(k, 6), 0.0034, side], [o + teeth * rough(k, 7), 0.0014, side], [o - b * 0.4, 0.0004, side], [o - b * 1.2, 0, BROWN], [0, 0, BROWN]];
    });
    const jelly = swept(7, (k, o) => {
      const i = Math.min(HEART[k], o - 0.0002);
      const soft = Math.min(i, mix(i, 0.0096, 0.75));
      return [[0, 0.0084, BAKED], [soft * 0.5, 0.00835, BAKED], [mix(soft, i, 0.4) * 0.86, 0.0079, BAKED], [i, 0.0066, BAKED], [Math.max(i, o - 0.001), 0.006, BAKED], [o - 0.0005, 0.005, BAKED], [Math.max(0.001, o - 0.0012), 0.0041, BAKED]];
    });
    const jam = mat('#8C0610', { rough: 0.2, shine: 0.62, glow: '#FF0602', power: 0.06 });
    put(cake, upper.g, dough);
    put(cake, lower.g, dough);
    put(cake, jelly.g, jam);
    // A lamp in the bottom of each prick, dark until it is wanted.
    const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.00125, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false }), PRICKS);
    lamps.raycast = () => {};
    cake.add(lamps);
    const spot = new THREE.Matrix4();
    const ink = new THREE.Color();
    const glow = halo(cake, '#FF2A14', 0.11, [0, 0.014, 0], 0);
    const shown = [];
    const embers = motes(cake, PRICKS, '#FF1A08');
    const bitten = (n) => {
      for (const part of [upper, lower, jelly]) part.bite(n);
      for (let k = 0; k < PRICKS; k += 1) {
        const a = (k / PRICKS) * TAU;
        const whole = reach(Math.round((k / PRICKS) * SIDES) % SIDES, n)[0] > 0.0236;
        shown[k] = whole;
        lamps.setMatrixAt(k, spot.makeScale(...(whole ? [1, 1, 1] : [0, 0, 0])).setPosition(Math.sin(a) * 0.0222, 0.01045, Math.cos(a) * 0.0222));
      }
      lamps.instanceMatrix.needsUpdate = true;
    };
    bitten(0);
    // Crumbs: a few always there, the rest fall when it is bitten.
    const N = 24;
    const LAID = 9;
    const lump = new THREE.IcosahedronGeometry(1, 0);
    const lp = lump.attributes.position;
    for (let k = 0; k < lp.count; k += 1) { const s = 0.8 + 0.6 * hash(Math.round(lp.getX(k) * 90) + Math.round(lp.getY(k) * 70) * 3 + Math.round(lp.getZ(k) * 50) * 7); lp.setXYZ(k, lp.getX(k) * s, lp.getY(k) * s * 0.75, lp.getZ(k) * s); }
    lump.computeVertexNormals();
    const bits = new THREE.InstancedMesh(lump, mat('#C98A3C', { rough: 0.95, shine: 0.7 }), N);
    bits.frustumCulled = false;
    bits.raycast = () => {};
    g.add(bits);
    const crumbs = Array.from({ length: N }, (_, k) => {
      const [a, r] = [hash(k * 3.7) * TAU, 0.034 + 0.016 * hash(k * 2.9)];
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: dish(r) + 0.0004, vx: 0, vy: 0, vz: 0, size: k < LAID ? 0.0005 + 0.0008 * hash(k * 9.1) : 0, down: true, spin: hash(k) * TAU };
    });
    const lay = (c, k) => bits.setMatrixAt(k, spot.makeRotationY(c.spin).scale(from.setScalar(Math.max(1e-6, c.size))).setPosition(c.x, c.y, c.z));
    let next = LAID;
    const from = new THREE.Vector3();
    crumbs.forEach(lay);
    const spill = (n, x, z, push = 0.12) => {
      for (let k = 0; k < n; k += 1) {
        const c = crumbs[next];
        next = next + 1 < N ? next + 1 : LAID;
        from.set(x + (hash(next + n) - 0.5) * 0.012, 0.007, z + (hash(next * 3) - 0.5) * 0.012);
        cake.localToWorld(from);
        g.worldToLocal(from);
        const a = Math.random() * TAU;
        Object.assign(c, { x: from.x, y: from.y, z: from.z, vx: Math.sin(a) * push * Math.random(), vz: Math.cos(a) * push * Math.random(), vy: push * (0.6 + 1.4 * Math.random()), size: 0.0006 + 0.0012 * Math.random() ** 2, down: false });
      }
    };
    // The steam of the tea it was meant for.
    const STEAM = 90;
    const steam = motes(g, STEAM, '#E9E4DA', { additive: false });
    const state = { step: 0, held: 0, near: 0, want: 0, light: 0, beeps: 0, all: 0, steam: 0, round: 0, up: 0, size: 1 };
    const tip = spring(0, 15, 0.2);
    const sway = spring(0, 13, 0.18);
    const lift = (seconds, wait = 0) => play.go(seconds, (p) => { state.held = back(p); }, wait);
    const lower2 = (seconds, wait) => play.go(seconds, (p) => { state.held = 1 - ease(p); if (p === 1) { sounds.struck(2350, { of: 'glass', len: 0.3, level: 0.03 }); sounds.thud(0, 0.04, 170); tip.push(0.9); } }, wait);
    const crunch = (wait) => { play.at(wait, () => { for (let k = 0; k < 6; k += 1) { sounds.air(2300 - k * 190, { at: k * 0.028 + 0.012 * hash(k), len: 0.035, level: 0.11 - k * 0.012, q: 1.1 }); sounds.air(700, { at: k * 0.031, len: 0.03, level: 0.06, kind: 'lowpass' }); } }); for (let k = 1; k < 4; k += 1) play.at(wait + 0.12 + k * 0.17, () => sounds.air(900, { len: 0.07, level: 0.03, q: 0.8 })); };
    // Towards the mouth, a snap, and away with what is left.
    const mouth = (wait, n, count) => {
      play.go(0.44, (p) => { state.near = p < 0.55 ? ease(p / 0.55) : 1 - ease((p - 0.55) / 0.45); }, wait);
      crunch(wait + 0.24);
      play.at(wait + 0.24, () => { const [x, z] = BITES[Math.min(n, 3) - 1]; spill(count, x * 0.5, z * 0.5); if (n <= 3) bitten(Math.min(n, 3)); tip.push(-3.2); sway.push(n % 2 ? 2.2 : -2.2); });
    };
    return {
      group: g,
      line: () => ['Stand back. I know how to use this', 'All right, it is a biscuit', 'Waste not. There are always more'][state.step],
      click() {
        if (play.busy) return;
        const step = state.step;
        state.step = (step + 1) % 3;
        if (step === 0) {
          const rings = state.round % 2 === 1;
          state.round += 1;
          lift(0.55);
          sounds.air(500, { to: 1300, len: 0.25, level: 0.03 });
          let [t, gap] = [0.75, 0.46];
          for (let k = 1; k < PRICKS; k += 1) {
            play.at(t, () => { state.beeps = k; state.light = 1; sounds.tone(1480 + k * 22, { len: 0.07, level: 0.045, wave: 'square', band: 3400 }); sounds.click(0, 0.02, 4200); });
            t += gap;
            gap = Math.max(0.1, gap * 0.82);
          }
          // One before the end. Nothing. Then a crumb.
          if (rings) play.at(t + 0.75, () => { state.beeps = PRICKS; state.light = 1; sounds.struck(2093, { of: 'bell', len: 1.6, level: 0.09 }); tip.push(1.6); });
          play.at(t + 1.05, () => { spill(1, 0, 0.026, 0.01); sway.push(0.9); });
          play.at(t + 1.32, () => sounds.struck(3900, { of: 'glass', len: 0.12, level: 0.022 }));
          play.go(0.5, (p) => { state.beeps = p < 1 ? state.beeps : 0; state.all = ease(p); if (p === 1) state.all = 0; }, t + 1.9);
          lower2(0.6, t + 1.9);
        }
        if (step === 1) { lift(0.42); mouth(0.5, 1, 9); lower2(0.6, 2.1); }
        if (step === 2) {
          lift(0.42);
          mouth(0.5, 2, 7);
          mouth(1.15, 3, 7);
          mouth(1.8, 4, 6);
          play.at(2.05, () => { state.size = 0; });
          // The empty saucer a moment, then another where there was none.
          play.at(2.85, () => { bitten(0); state.held = 0; state.up = 0; state.steam = 1; tip.value = tip.to = 0; for (const [f, d] of [[392, 0], [523, 0.09], [784, 0.18]]) sounds.tone(f, { at: d, len: 0.7, level: 0.03, attack: 0.05 }); sounds.air(300, { to: 1800, len: 0.8, level: 0.03, attack: 0.3 }); });
          play.go(0.75, (p) => { state.size = 0.92 + 0.08 * ease(p); state.up = 1 - back(p); if (p === 1) { state.up = 0; tip.push(0.8); sounds.struck(2350, { of: 'glass', len: 0.35, level: 0.035 }); } }, 2.9);
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const h = state.held;
        const eye = ctx.eye;
        const y = LIES + 0.005 + h * (HOLD - LIES) - state.up * 0.014;
        const yaw = eye ? Math.atan2(eye.x, eye.z) : 0;
        const high = eye ? Math.atan2(eye.y - y, Math.hypot(eye.x, eye.z)) : 0.4;
        const toward = state.near * 0.022;
        hand.position.set(Math.sin(yaw) * toward, y + bump(clamp(h)) * 0.004 * (h < 1 ? 1 : 0), Math.cos(yaw) * toward);
        const breath = h * 0.02 * Math.sin(t * 2.1);
        hand.rotation.set(h * (Math.PI / 2 - high) * 0.94 + tip.tick(dt) * 0.12 + breath, yaw * clamp(h), sway.tick(dt) * 0.12);
        hand.visible = state.size > 0;
        hand.scale.setScalar(Math.max(0.001, state.size));
        // The jam's light: up on each beep, and quickly down.
        state.light *= Math.exp(-dt * (state.beeps > 7 ? 9 : 5.5));
        const on = Math.max(state.light, (ctx.buzz ?? 0) * (0.3 + 0.2 * Math.sin(t * 31)));
        jam.emissiveIntensity = 0.06 + 0.85 * on;
        glow.material.opacity = 0.26 * on;
        under.material.opacity = 0.6 * (1 - 0.93 * clamp(h)) * (state.size > 0 ? clamp(1 - state.up) : 0);
        for (let k = 0; k < PRICKS; k += 1) {
          const lit = (PRICKS - k + 6) % PRICKS < state.beeps ? 1 - state.all : 0;
          lamps.setColorAt(k, ink.setRGB(mix(0.05, 1, lit), mix(0.014, 0.018, lit), mix(0.004, 0.006, lit)));
          const a = (k / PRICKS) * TAU;
          embers.set(k, Math.sin(a) * 0.0222, 0.0118, Math.cos(a) * 0.0222, 0.0085, shown[k] ? lit * (0.55 + 0.45 * on) : 0);
        }
        embers.done();
        lamps.instanceColor.needsUpdate = true;
        // Crumbs fall, hop once and lie.
        const h2 = Math.min(dt, 0.04);
        crumbs.forEach((c, k) => {
          if (!c.down) {
            c.vy -= 9.8 * 0.5 * h2;
            c.x += c.vx * h2; c.y += c.vy * h2; c.z += c.vz * h2;
            c.spin += h2 * 9;
            const floor = dish(Math.hypot(c.x, c.z)) + c.size * 0.5;
            if (c.y < floor) { c.y = floor; if (c.vy > -0.12) c.down = true; c.vy *= -0.3; c.vx *= 0.5; c.vz *= 0.5; }
          }
          lay(c, k);
        });
        bits.instanceMatrix.needsUpdate = true;
        // Two curls of steam that wind about each other and thin out.
        state.steam *= Math.exp(-Math.min(dt, 0.1) * 0.42);
        const thick = state.steam < 0.02 ? 0 : state.steam;
        for (let k = 0; k < STEAM; k += 1) {
          const p = ((k / STEAM) * 1 + t * 0.22) % 1;
          const s = k % 2 ? 1 : -1;
          const a = p * 10 - t * 0.6;
          steam.set(k, s * Math.sin(a) * (0.002 + 0.009 * p) + 0.006 * p * Math.sin(p * 4 + t * 0.7), 0.013 + p * 0.095, s * Math.cos(a) * (0.002 + 0.008 * p), 0.006 + 0.019 * p, thick * 0.2 * bump(p) * clamp((1.02 - state.steam) * 9));
        }
        steam.done();
      },
    };
  },
};
