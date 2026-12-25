// Two silver dessert spoons of one set, fiddle handled, thread edged, with the maker's marks on their
// backs. First they get up on their handles, back to back, and play themselves: clack-a-clack. Then a
// quicker one, hopping up a scale along the table and down again, with a leap and a turn to finish.
// Then they take their bow, the handles bending, one a little late; and lie down crossed. If someone
// waits on the owner the upper one taps, now and then, as at a wedding.
import { THREE, mat, group, put, shade, clockwork, sounds, canvasTex, reliefOf, hash, mix, ease, back, bump, clamp, cloud, scratch, disc, TAU, LOW } from './craft.js';

const LONG = 0.18;                                  // from the foot of the handle to the tip of the bowl
const NECK = 0.12;                                  // where the bowl begins
const LOW_BY = 0.0088;                              // the bowl's back and the foot under the rim
const FEET = 0.024;                                 // how far each stands from the middle
const MEET = -(FEET - 0.0098) / 0.148;              // the lean at which their backs touch
const [ROWS, HALF] = [74, 11];

const soft = (a, b, v) => ease(clamp((v - a) / (b - a)));
// Half its width at a height y over the foot: the fiddle, its shoulders, the neck, two small shoulders, the bowl.
function wide(y) {
  const fiddle = mix(0.0112, 0.0072, soft(0.012, 0.056, y));
  let w = mix(fiddle, 0.0027, soft(0.056, 0.066, y));
  if (y < 0.011) w *= Math.sqrt(Math.max(0, 1 - ((0.011 - y) / 0.011) ** 2.3));
  w += 0.0019 * soft(0.104, 0.108, y) * (1 - soft(0.1105, 0.119, y));
  const at = 0.149;
  const e = (y - at) / (y > at ? LONG - at : 0.0325);
  const bowl = Math.abs(e) < 1 ? 0.0193 * Math.sqrt(1 - Math.abs(e) ** 2.05) : 0;
  return y > at ? bowl : Math.hypot(bowl, w * (1 - soft(NECK, at, y)));
}
const deep = (y) => 0.0078 * Math.sin(Math.PI * clamp((y - 0.1175) / (LONG - 0.1175)) ** 0.92) ** 0.72;
const line = (y) => mix(-0.0076, 0.0052, Math.sin(clamp(y / 0.104) * Math.PI / 2) ** 1.4) - 0.0052 * soft(0.098, 0.128, y);
const thick = (y) => mix(mix(0.0011, 0.0017, soft(0.03, 0.1, y)), 0.00062, soft(0.112, 0.132, y));

// A mould for spoons, foot at the origin, bowl up, its hollow toward +z. Each cast has its own bend(a),
// which bows it from the waist.
function mould() {
  const [place, uv, index] = [[], [], []];
  const ring = HALF * 2 + 2;
  // Cut finest where its outline turns: both ends, the shoulders and the neck.
  const near = (y, at, by) => Math.exp(-(((y - at) / by) ** 2));
  const fine = (y) => 1 + 7 * near(y, 0, 0.006) + 3.2 * near(y, 0.061, 0.0065) + 3.4 * near(y, 0.1075, 0.005) + 3.6 * near(y, 0.118, 0.007) + 7 * near(y, LONG, 0.007);
  const sums = [0];
  for (let k = 0; k < 900; k += 1) sums.push(sums[k] + fine(((k + 0.5) / 900) * LONG));
  let at = 0;
  const heights = Array.from({ length: ROWS + 1 }, (_, j) => {
    const want = (j / ROWS) * sums[900];
    while (at < 899 && sums[at + 1] < want) at += 1;
    return j === ROWS ? LONG : ((at + (want - sums[at]) / (sums[at + 1] - sums[at])) / 900) * LONG;
  });
  heights.forEach((y, j) => {
    const w = j === 0 || j === ROWS ? 0.00002 : Math.max(0.00002, wide(y));
    const t = thick(y) * Math.min(1, w / 0.0022);
    for (let k = 0; k < ring; k += 1) {
      const face = k <= HALF;
      const a = ((face ? k : k - 1) / (HALF * 2)) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const x = w * c;
      place.push(x, y, line(y) - deep(y) * (1 - c * c) ** 0.86 + Math.sign(Math.round(s * 1e6)) * t * Math.abs(s) ** 0.55);
      uv.push((face ? 0.25 : 0.75) + (x / 0.0193) * 0.24, y / LONG);
      if (j < ROWS && k !== HALF && k !== ring - 1) { const q = j * ring + k; index.push(q, q + 1, q + ring, q + 1, q + ring + 1, q + ring); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  g.setIndex(index);
  g.computeVertexNormals();
  // Front and back are one piece at the rim.
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let j = 0; j <= ROWS; j += 1) for (const [a, b] of [[HALF, HALF + 1], [ring - 1, 0]]) {
    const [p, q] = [j * ring + a, j * ring + b];
    v.set(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
    n.setXYZ(p, v.x, v.y, v.z);
    n.setXYZ(q, v.x, v.y, v.z);
  }
  const still = [Float32Array.from(g.attributes.position.array), Float32Array.from(n.array)];
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.09, 0), 0.13);
  const bow = (cast, a) => {
    const { position: p, normal: m } = cast.attributes;
    let [cy, cz, y0] = [0, 0, 0];
    heights.forEach((y, j) => {
      const mid = a * soft(0.018, 0.112, (y + y0) / 2);
      cy += Math.cos(mid) * (y - y0);
      cz += Math.sin(mid) * (y - y0);
      y0 = y;
      const f = a * soft(0.018, 0.112, y);
      const [c, s] = [Math.cos(f), Math.sin(f)];
      for (let k = 0; k < ring; k += 1) {
        const q = j * ring + k;
        const z = still[0][q * 3 + 2];
        p.setXYZ(q, still[0][q * 3], cy - z * s, cz + z * c);
        m.setXYZ(q, still[1][q * 3], still[1][q * 3 + 1] * c - still[1][q * 3 + 2] * s, still[1][q * 3 + 1] * s + still[1][q * 3 + 2] * c);
      }
    });
    p.needsUpdate = m.needsUpdate = true;
  };
  return () => {
    const cast = g.clone();
    let was = 0;
    return { g: cast, bend(a) { if (Math.abs(a - was) > 1e-5) bow(cast, was = a); } };
  };
}

// Its face on the left half, its back on the right: tarnish in the corners, a thread along the edges of
// the fiddle, a family's rings engraved on the front, four marks struck in the back.
// `bare` is its engraving alone, for the relief.
function drawSilver(pen, w, h, bare = false) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  if (!bare) {
    cloud(pen, w, h, 26, 'rgba(92,70,44,', 0.16, 5);
    for (let k = 0; k < 120; k += 1) scratch(pen, w, h, k, 'rgba(60,50,40,' + 0.2 * hash(k) + ')');
  }
  const X = (side, x) => (side + (x / 0.0193) * 0.24) * w;
  const Y = (y) => h - (y / LONG) * h;
  for (const side of [0.25, 0.75]) for (const [ink, by, fat] of [['rgba(30,20,12,0.92)', 0, 4.5], ['rgba(30,20,12,0.55)', 7, 2]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = fat;
    pen.beginPath();
    for (const s of [-1, 1]) for (let k = 0; k <= 40; k += 1) { const y = 0.0024 + (k / 40) * 0.057; const x = Math.max(0, wide(y) - 0.0015); pen[k ? 'lineTo' : 'moveTo'](X(side, s * x) + by, Y(y)); }
    pen.stroke();
  }
  // The tarnish that stays round the neck.
  if (!bare) for (const side of [0.25, 0.75]) { const g = pen.createRadialGradient(w * side, Y(0.121), 2, w * side, Y(0.121), 46); g.addColorStop(0, 'rgba(50,34,20,0.28)'); g.addColorStop(1, 'rgba(50,34,20,0)'); pen.fillStyle = g; pen.fillRect(w * side - 50, Y(0.121) - 50, 100, 100); }
  const cut = (draw) => { for (const [ink, by] of [['rgba(255,255,255,0.95)', 1.6], ['rgba(34,24,16,0.85)', 0]]) { pen.save(); pen.translate(by, by); pen.strokeStyle = pen.fillStyle = ink; draw(); pen.restore(); } };
  const hoop = (x, y, r, fat) => { pen.lineWidth = fat; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
  cut(() => {
    const [x, y] = [w * 0.25, Y(0.024)];
    hoop(x, y, 33, 4); hoop(x, y, 27, 2);
    hoop(x - 9, y + 7, 12, 2); hoop(x + 11, y - 9, 9, 2); hoop(x + 13, y + 13, 5, 1.6);
    disc(pen, x - 9, y + 7, 3); disc(pen, x - 13, y - 14, 2.4); disc(pen, x + 11, y - 9, 2);
    pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(x - 26, y - 8); pen.lineTo(x + 24, y + 16); pen.moveTo(x - 9, y + 7); pen.lineTo(x + 11, y - 9); pen.stroke();
    // A spray of leaves running up from it.
    for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) { pen.lineWidth = 2; pen.beginPath(); pen.moveTo(x, y - 42 - k * 13); pen.quadraticCurveTo(x + s * (15 - k), y - 44 - k * 13, x + s * (17 - k * 1.6), y - 60 - k * 13); pen.quadraticCurveTo(x + s * 4, y - 58 - k * 13, x, y - 42 - k * 13); pen.stroke(); }
  });
  ['II', 'S', 'D', '10'].forEach((sign, k) => {
    const [x, y] = [w * 0.75, Y(0.022 + k * 0.0088)];
    pen.fillStyle = 'rgba(38,26,16,0.82)';
    pen.beginPath(); pen.moveTo(x - 15, y - 17); pen.lineTo(x + 15, y - 17); pen.lineTo(x + 15, y + 8); pen.quadraticCurveTo(x + 12, y + 17, x, y + 20); pen.quadraticCurveTo(x - 12, y + 17, x - 15, y + 8); pen.closePath(); pen.fill();
    pen.fillStyle = '#FFFFFF';
    pen.font = '700 22px Georgia, serif';
    pen.textAlign = 'center';
    pen.fillText(sign, x, y + 7);
  });
}

const FLAT = -Math.PI / 2;
const lie = (yaw, along, aside, up = 0, tip = 0) => {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: s * along + c * aside, y: LOW_BY + up, z: c * along - s * aside, yaw, tilt: FLAT - tip, roll: 0, bend: 0 };
};
const SIDE = [lie(1.16, 0.093, -0.0208), lie(1.06, 0.086, 0.0208)];
// The second lies over the first, handle on handle.
const CROSS = [lie(0.8, 0.07, 0), lie(1.52, 0.07, 0, 0.0072, 0.048)].map((q) => ({ ...q, x: q.x + 0.0165, z: q.z + 0.007 }));

const clack = (at = 0, level = 0.07, note = 0) => {
  const f = 1780 * 2 ** (note / 12);
  sounds.struck(f, { at, len: 0.34, level: level * 0.5, of: 'tin' });
  sounds.struck(f * 0.62, { at, len: 0.5, level, of: 'wood' });
  sounds.click(at, level * 0.6, 4200);
};
const clatter = (at = 0) => { [0, 0.07, 0.12, 0.155, 0.18].forEach((d, k) => clack(at + d, 0.05 * 0.7 ** k, k % 2 ? 3 : -2)); };
const LINES = ['Two spoons. They have a number ready', 'They know a faster one', 'They would like to take a bow'];

export default {
  id: 'spoons',
  area: 'bedroom',
  place: 'by the tea on the little table',
  line: LINES[0],
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const silver = mat('#CFCFCB', {
      rough: 0.18, metal: 0.98, shine: 0.74, deep: 0.8, glow: LOW ? null : '#1E1B17', map: canvasTex(512, 1024, drawSilver),
      relief: reliefOf(256, 512, (pen) => { pen.scale(0.5, 0.5); drawSilver(pen, 512, 1024, true); }, 2.4),
    });
    const cast = mould();
    const two = SIDE.map((pose) => {
      const s = cast();
      const hold = group(g);
      hold.rotation.order = 'YXZ';
      put(hold, s.g, silver);
      const under = shade(g, 0.017, 0.074, 0.62);
      under.material.polygonOffsetFactor = 0;       // or it shows through the bowl
      return { ...s, hold, pose: { ...pose }, shade: under };
    });
    let count = 0;
    let next = 6;
    // One spoon from wherever it is to where it should be, over a hill of `hill`.
    const one = (k, seconds, want, wait = 0, curve = ease, hill = 0) => {
      let from = null;
      play.go(seconds, (p) => {
        const q = two[k].pose;
        from ??= { ...q };
        for (const key of Object.keys(want)) q[key] = mix(from[key], want[key], p === 1 ? 1 : curve(p));
        if (hill) q.y += hill * bump(p);
      }, wait);
    };
    const go = (seconds, wants, ...rest) => two.forEach((s, k) => one(k, seconds, wants(k), ...rest));
    // Back to back round a place, turned by `turn`, `open` apart.
    const pair = (k, turn, x = 0, y = 0, open = 0, lean = 0) => {
      const yaw = turn + (k ? 1 : -1) * Math.PI / 2;
      return { x: x + Math.sin(yaw) * FEET, y, z: Math.cos(yaw) * FEET, yaw, tilt: MEET + open + (k ? -lean : lean), roll: 0, bend: 0 };
    };
    // The tune: when they meet. Between two beats they swing apart and come back.
    const beats = (from, times, pose) => {
      const last = times[times.length - 1];
      play.go(last, (p) => {
        const t = p * last;
        let k = 0;
        while (k < times.length - 2 && t >= times[k + 1]) k += 1;
        const gap = times[k + 1] - times[k];
        const u = clamp((t - times[k]) / gap);
        const open = p === 1 ? 0 : Math.sin(Math.PI * u) ** 0.8 * Math.min(0.34, 0.07 + gap * 0.75);
        two.forEach((s, i) => Object.assign(s.pose, pose(i, p, k, u, open)));
      }, from);
    };
    const turned = 0.62;
    // They stir where they lie, then swing up on their feet.
    const rise = (turn, x = 0) => {
      two.forEach((s, k) => play.go(0.18, (p) => { s.pose.roll = Math.sin(p * Math.PI * 4) * 0.12 * (1 - p); }, k * 0.04));
      clack(0.02, 0.03, 5);
      clack(0.1, 0.03, 2);
      go(0.7, (k) => pair(k, turn, x), 0.24, back, 0.035);
      sounds.air(700, { at: 0.24, to: 1900, len: 0.4, level: 0.02 });
    };
    const dropping = (p) => (p < 0.55 ? (p / 0.55) ** 2.2 : 1 - 0.06 * Math.abs(Math.sin(((p - 0.55) / 0.45) * TAU)) * (1 - p) / 0.45);
    const down = (at, wants) => { go(0.6, (k) => wants[k], at, dropping, 0.012); clatter(at + 0.33); };
    const acts = [
      () => {
        rise(turned);
        const times = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 14, 16].map((n) => n * 0.2);
        beats(1, times, (k, p, n, u, open) => pair(k, turned + Math.sin(p * TAU * 2) * 0.32, 0, 0.007 * bump(u) * (n % 3 === 0 ? 1 : 0.25), open, Math.sin(p * TAU * 4) * 0.05));
        times.forEach((at, k) => clack(1 + at, k % 3 === 0 ? 0.085 : 0.055, k % 3 === 0 ? -3 : 0));
        down(4.5, SIDE);
      },
      () => {
        rise(turned + 0.35, -0.055);
        const scale = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0];
        const times = scale.map((_, k) => k * 0.135);
        const spot = (n) => mix(-0.055, 0.055, scale[n] / 12);
        const face = (n) => turned + mix(0.35, -0.35, scale[n] / 12);
        beats(1, times, (k, p, n, u, open) => pair(k, mix(face(n), face(n + 1), ease(u)), mix(spot(n), spot(n + 1), ease(u)), 0.024 * bump(u), open, 0.09 * bump(u) * (n < 7 ? 1 : -1)));
        scale.forEach((n, k) => { clack(1 + times[k], 0.06, n - 5); sounds.struck(880 * 2 ** (n / 12), { at: 1 + times[k], len: 0.5, level: 0.03, of: 'glass' }); });
        // The flourish: a crouch, a leap to the middle, once round, and two on landing.
        const end = 1 + times[times.length - 1];
        play.go(0.2, (p) => two.forEach((s, k) => Object.assign(s.pose, pair(k, face(0) - 0.25 * ease(p), -0.055, 0, 0.12 * ease(p)))), end);
        play.go(0.78, (p) => two.forEach((s, k) => Object.assign(s.pose, pair(k, face(0) - 0.25 + (p === 1 ? 0 : ease(p) * TAU), -0.055 * (1 - ease(p)), 0.42 * p * (1 - p), 0.12 * (1 - p) + 0.62 * bump(p)))), end + 0.2);
        sounds.air(600, { at: end + 0.2, to: 2600, len: 0.6, level: 0.03 });
        clack(end + 0.98, 0.1, 7);
        const last = [0, 0.13, 0.26, 0.66];
        beats(end + 0.98, last, (k, p, n, u, open) => pair(k, face(0) - 0.25, 0, 0, open));
        last.slice(1).forEach((d, k) => clack(end + 0.98 + d, k === 2 ? 0.11 : 0.06, k === 2 ? 12 : 7));
        down(end + 1.95, SIDE);
      },
      (ctx) => {
        const to = ctx?.eye ? clamp(Math.atan2(ctx.eye.x, ctx.eye.z), -2.4, 2.4) : 0;
        const [s, c] = [Math.sin(to), Math.cos(to)];
        const post = (k) => { const a = (k ? 1 : -1) * 0.029; return { x: c * a - s * 0.03, y: 0, z: -s * a - c * 0.03, yaw: to + (k ? 0.24 : -0.24), tilt: 0, roll: 0, bend: 0 }; };
        go(0.75, post, 0, back, 0.03);
        clack(0.62, 0.05, 0);
        clack(0.68, 0.05, 4);
        // The first bows low; the second looks, and hurries after it.
        const LOW_BOW = { bend: 0.95, tilt: -0.05 };
        one(0, 0.22, { bend: -0.16 }, 0.95);
        one(0, 0.75, LOW_BOW, 1.17, back);
        one(1, 0.22, { yaw: to - 1.1 }, 1.4);
        one(1, 0.22, { yaw: to + 0.24 }, 1.85);
        one(1, 0.42, LOW_BOW, 2.08, back);
        sounds.tone(300, { at: 1.17, to: 190, len: 0.6, level: 0.03, wave: 'triangle', vib: [9, 12] });
        sounds.tone(420, { at: 2.08, to: 250, len: 0.36, level: 0.03, wave: 'triangle', vib: [13, 16] });
        go(0.6, () => ({ bend: 0, tilt: 0 }), 3.1, back);
        sounds.tone(200, { at: 3.1, to: 340, len: 0.5, level: 0.025, wave: 'triangle', vib: [10, 12] });
        go(0.8, (k) => CROSS[k], 3.95, dropping, 0.02);
        clatter(4.39);
        sounds.struck(2100, { at: 4.42, len: 1.4, level: 0.02, of: 'glass' });
      },
    ];
    const settle = () => two.forEach((s) => {
      const q = s.pose;
      s.hold.position.set(q.x, q.y, q.z);
      s.hold.rotation.set(q.tilt, q.yaw, q.roll);
      s.bend(q.bend);
      const flat = clamp(-Math.sin(q.tilt));
      const reach = 0.09 * flat + 0.0076 * (1 - flat);
      s.shade.position.set(q.x - Math.sin(q.yaw) * reach, 0.0006, q.z - Math.cos(q.yaw) * reach);
      s.shade.rotation.y = q.yaw;
      s.shade.scale.set(1, 1, mix(0.24, 1, flat));
      s.shade.material.opacity = 0.62 / (1 + Math.max(0, q.y - LOW_BY) * 30);
    });
    settle();
    return {
      group: g,
      line: () => LINES[count % 3],
      click(part, ctx) {
        if (play.busy) return;
        acts[count % 3](ctx);
        count += 1;
      },
      frame(t, dt, ctx) {
        play.tick(t);
        // Someone is waiting: a small tap on the table.
        next -= Math.min(dt, 0.1);
        if (next < 0 && !play.busy) {
          next = 9;
          if (ctx?.waiting) {
            const q = two[1].pose;
            const was = q.y;
            play.go(0.5, (p) => { q.y = was + (p < 1 ? 0.004 * Math.abs(Math.sin(p * TAU)) : 0); });
            clack(0.25, 0.02, 7);
            clack(0.5, 0.02, 7);
          }
        }
        settle();
      },
    };
  },
};
