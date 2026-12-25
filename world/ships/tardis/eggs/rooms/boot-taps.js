// A pair of child's tap shoes by the stove, red, with their ribbons undone. Asked, they do a time step. Asked again they answer a
// rhythm knocked on their toes: a knock on one, a knock on the other, and they play it back with a flourish. Three knocks
// together and they do the big finish. They are only ever still when the stove is looked at.
import { THREE, TAU, hash, clamp, lerp, smooth, steel, group, rope, turned, join, heightTex, canvasTex } from './bits.js';
import { sheet } from '../kit.js';

// A step is [when, which shoe, toe or heel, how high]; a shoe is 0 the left, 1 the right.
const TIME = (() => { const all = []; for (let bar = 0; bar < 2; bar += 1) { const b = bar * 1.76, s = bar; all.push([b, s, 't', 0.5], [b + 0.22, s, 'h', 0.4], [b + 0.44, 1 - s, 't', 0.8], [b + 0.55, s, 't', 0.4], [b + 0.77, 1 - s, 'h', 0.6], [b + 0.99, s, 't', 0.7], [b + 1.21, 1 - s, 't', 0.5], [b + 1.32, 1 - s, 'h', 0.5], [b + 1.54, s, 'h', 0.9]); } return all; })();
const FINISH = (() => { const all = []; let t = 0; for (let k = 0; k < 16; k += 1) { all.push([t, k % 2, k % 4 < 2 ? 't' : 'h', 0.4 + k * 0.03]); t += 0.14 - k * 0.0038; } all.push([t + 0.12, 0, 'h', 2.4], [t + 0.12, 1, 'h', 2.4]); return all; })();

export default {
  id: 'boot-taps',
  name: 'Two shoes that know a time step',
  room: 'kitchen',
  place: { at: [-2.05, 0.45, 8.1], turn: 0.35 },
  line: (f) => f.state.says ?? 'A child’s tap shoes, by the fire to dry',
  hold: { face: [0.5, 0.35, 0], size: 0.185, at: [0, 0.036, 0] },
  parts: { left: (f) => (f.state.dancing ? 'Mind your fingers' : 'Knock on this one'), right: (f) => (f.state.dancing ? 'Mind your fingers' : 'Or this one') },
  sound: {
    tap: (s, toe, side, loud) => { const p = toe ? 2700 : 1650; s.noise({ band: p, q: 3, for: 0.03, loud: 0.62 * loud, rise: 0.001, pan: side ? 0.3 : -0.3 }); s.ring(p * 1.35, { for: 0.1, loud: 0.13 * loud, pan: side ? 0.3 : -0.3 }); s.tone({ pitch: toe ? 330 : 190, to: toe ? 210 : 110, for: 0.06, loud: 0.4 * loud }); },
    band: (s, long) => { for (let k = 0; k * 0.44 < long; k += 1) { s.tone({ wave: 'triangle', pitch: [131, 98, 110, 98][k % 4], at: k * 0.44, for: 0.2, loud: 0.26 }); if (k % 2) for (const p of [330, 392, 494]) s.tone({ wave: 'triangle', pitch: p, at: k * 0.44, for: 0.11, loud: 0.09 }); } },
    end: (s) => { [262, 330, 392, 523].forEach((p) => s.tone({ wave: 'triangle', pitch: p, for: 0.9, loud: 0.17 })); s.ring(2093, { for: 1.4, loud: 0.12 }); },
  },
  make(f) {
    const L = 0.142, W = 0.0252;
    const half = (v) => W * (v < 0.4 ? 0.78 - 0.09 * Math.sin(clamp((v - 0.1) / 0.3) * Math.PI) : 0.78 + 0.27 * Math.sin(clamp((v - 0.4) / 0.6) ** 0.8 * Math.PI)) * Math.sqrt(clamp(1 - (Math.max(0, v - 0.8) / 0.203) ** 2)) * Math.sqrt(clamp(1 - (Math.max(0, 0.15 - v) / 0.156) ** 2));
    const patent = f.finish({ ink: '#C4141C', rough: 0.1, coat: 1, soft: 0.15, worn: 0.35, dirt: '#4A0A0C', side: THREE.DoubleSide, height: heightTex(256, 256, (pen, w) => { pen.strokeStyle = 'rgba(40,40,40,0.6)'; pen.lineWidth = 2.5; for (let k = 0; k < 5; k += 1) { pen.beginPath(); pen.moveTo(w * 0.3, w * (0.3 + k * 0.022)); pen.quadraticCurveTo(w * 0.5, w * (0.33 + k * 0.026), w * 0.7, w * (0.3 + k * 0.022)); pen.stroke(); } }), deep: 0.0002 });
    const lining = f.finish({ ink: '#E8D2B0', rough: 0.85, worn: 0.5, side: THREE.DoubleSide });
    const plate = steel(f, { ink: '#D8DADC', rough: 0.2, worn: 0.6 });
    const hide = f.finish({ ink: '#7A4A28', rough: 0.6, worn: 0.6 });
    const silk = f.finish({ ink: '#E8303A', rough: 0.35, coat: 0.3, soft: 0.8, worn: 0.15, side: THREE.DoubleSide });
    const shoes = [-1, 1].map((s) => {
      const place = group(f, [s * 0.034, 0, 0], [0, -s * 0.12, 0]);
      const shoe = group(f, [0, 0, 0], [0, 0, 0], place);
      const bent = (v) => s * 0.0042 * Math.sin((v - 0.25) * 2.9) * (v > 0.25 ? 1 : 0);
      const outline = Array.from({ length: 72 }, (_, k) => { const q = k < 36 ? 1 : -1, v = k < 36 ? k / 35 : (71 - k) / 35; return new THREE.Vector2(bent(v) + q * half(v), -(v - 0.5) * L); });
      const flat = (from, to, grow, depth, y) => { const pts = outline.filter((p) => { const v = 0.5 - p.y / L; return v >= from - 1e-6 && v <= to + 1e-6; }).map((p) => p.clone().multiplyScalar(grow)); return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: depth * 0.6, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: depth * 0.2, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, y + depth * 0.2, 0); };
      const RISE = (v) => 0.0088 * smooth(clamp((0.44 - v) / 0.18));
      const sole = flat(0, 1, 1.03, 0.003, 0);
      const lift = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + RISE(clamp(0.5 + p.getZ(i) / L)) + 0.0014 + 0.002 * clamp((0.5 + p.getZ(i) / L - 0.84) / 0.16)); g.computeVertexNormals(); return g; };
      f.put(join([[lift(sole)], [flat(0, 0.24, 0.98, 0.0098, 0.0014)]]), hide, [0, 0, 0], [0, 0, 0], shoe);
      f.put(join([[flat(0, 0.215, 0.93, 0.0014, 0)], [lift(flat(0.69, 1, 0.95, 0.0014, -0.0014))]]), plate, [0, 0, 0], [0, 0, 0], shoe);
      // The toe: one arch from side to side; the quarters lap over it and go round the heel.
      const base = (q) => 0.0042 + RISE(q) + 0.002 * clamp((q - 0.84) / 0.16);
      const crown = (q) => lerp(0.0265, 0.0135, smooth(clamp((q - 0.52) / 0.48))) * Math.sqrt(clamp(1 - (Math.max(0, q - 0.86) / 0.136) ** 2));
      const arch = (q, b, inset) => [bent(q) - Math.cos(b) * half(q) * inset, base(q) + crown(q) * Math.max(0, Math.sin(b)) ** 0.82 * inset, (q - 0.5) * L * (inset < 1 ? 0.985 : 1)];
      // It closes at the tip like the end of an egg.
      const vamp = (inset) => (u, v) => { const t = clamp((v - 0.84) / 0.16), c = Math.sqrt(Math.max(0, 1 - t * t)), q = lerp(0.6 - 0.055 * Math.sin(u * Math.PI), 0.965, clamp(v / 0.84) ** 0.95), [x, y, z] = arch(q, u * Math.PI, inset); return [lerp(bent(0.98), x, c), lerp(base(0.98), y, c), z + 0.0046 * Math.sin((t * Math.PI) / 2)]; };
      const quarter = (inset) => (u, v) => {
        const a = (u - 0.5) * 3.66, k = 0.5 - 0.5 * Math.cos(a), q = lerp(0.012, 0.992, k), side = Math.sin(a), s = Math.sign(side) || 1;
        const w = half(q) * Math.min(1, Math.abs(side) * 3.2);
        const high = lerp(0.036, 0.0215, smooth(clamp(q / 0.5)));
        const wall = [bent(q) + s * w * (1 - 0.2 * v * v) * inset, base(q) + (high - RISE(q) - 0.0042) * v, ((q - 0.5) * L + 0.0034 * v * smooth(clamp(1 - q / 0.16))) * (inset < 1 ? 0.972 : 1)];
        const [x, y, z] = arch(q, s > 0 ? Math.PI - v * 0.96 : v * 0.96, inset);
        const p = smooth(clamp((q - 0.42) / 0.14));
        const out = inset < 1 ? 0 : 0.0007;
        return [lerp(wall[0], x + s * out, p), lerp(wall[1], y + out, p), lerp(wall[2], z, p)];
      };
      f.put(sheet(vamp(1), 34, 26), patent, [0, 0, 0], [0, 0, 0], shoe);
      f.put(sheet(quarter(1), 60, 10), patent, [0, 0, 0], [0, 0, 0], shoe);
      f.put(sheet(vamp(0.95), 20, 12), lining, [0, 0, 0], [0, 0, 0], shoe);
      f.put(sheet(quarter(0.95), 44, 6), lining, [0, 0.0002, 0], [0, 0, 0], shoe);
      f.put(join([[rope(Array.from({ length: 30 }, (_, k) => quarter(1)(k / 29, 1)), 0.0009, { segs: 62, sides: 7 })], [rope(Array.from({ length: 14 }, (_, k) => vamp(1)(0.22 + 0.56 * (k / 13), 0)), 0.0009, { segs: 26, sides: 7 })]]), silk, [0, 0, 0], [0, 0, 0], shoe);
      f.put(join([[sheet((u, v) => [(u - 0.5) * 0.03 * (0.9 - 0.1 * v), 0.0205 + RISE(0) * 0 + 0.0004, lerp(-0.058, 0.02, v)], 8, 8)]]), lining, [0, -0.008, 0], [0, 0, 0], shoe);
      // Its bow: two eyelets, loops and ends of ribbon, flat and creased.
      const bow = group(f, [s * 0.0, 0.0345, 0.0165], [0.35, 0, 0], shoe);
      const ribbon = (points, wide) => { const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))); return sheet((u, v) => { const p = c.getPointAt(v), t = c.getTangentAt(v), n = new THREE.Vector3(0, 1, 0.3).cross(t).normalize(); const w = wide * (0.75 + 0.25 * Math.sin(v * Math.PI)); return [p.x + n.x * (u - 0.5) * w, p.y + n.y * (u - 0.5) * w + 0.0006 * Math.sin(u * TAU), p.z + n.z * (u - 0.5) * w]; }, 5, 26); };
      f.put(join([...[-1, 1].flatMap((q) => [[ribbon([[0, 0, 0], [q * 0.009, 0.006, -0.002], [q * 0.0185, 0.0062, 0], [q * 0.0175, 0.0012, 0.0028], [q * 0.008, 0.0004, 0.001], [0, 0.0004, 0]], 0.0062)], [ribbon([[0, 0, 0.0005], [q * 0.006, -0.0012, 0.0085], [q * 0.0095, -0.0046, 0.0165], [q * 0.0155, -0.0112, 0.0225]], 0.0058)]]), [new THREE.SphereGeometry(0.0029, 16, 12), [0, 0.0012, 0], [0, 0, 0], [1, 0.8, 1]]]), silk, [0, 0, 0], [0, 0, 0], bow);
      f.part(s < 0 ? 'left' : 'right', place, 0.002);
      return { place, shoe, bow, s, hit: -9, high: 0.5, toe: true, yaw: -s * 0.12 };
    });
    f.own = { shoes, steps: null, heard: [] };
    f.state.n = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.dancing) return;
    const which = part === 'left' ? 0 : part === 'right' ? 1 : null;
    if (which === null || !state.n) { f.own.dance(TIME, 'A time step. They have been waiting to be asked'); return; }
    // Knocked on: that shoe answers with a tap, and they remember it.
    const shoe = o.shoes[which];
    f.say('tap', true, which, 1);
    Object.assign(shoe, { hit: f.t, high: 0.45, toe: true, knocked: true });
    o.heard.push([f.t, which]);
    if (o.heard.length > 14) o.heard.shift();
    state.last = f.t;
    state.says = o.heard.length === 1 ? 'Go on. They are listening' : 'And?';
  },
  every(f) {
    const { own: o, state } = f;
    o.dance ??= (steps, says) => {
      state.n += 1;
      state.dancing = f.t + 0.35;
      state.says = says;
      o.steps = steps;
      o.done = -1;
      o.heard = [];
      const long = steps.at(-1)[0];
      if (steps !== o.echo) f.after(0.35, () => f.say('band', long));
      f.after(long + 0.5, () => { if (steps === FINISH) f.say('end'); });
      f.after(long + 1.3, () => { state.dancing = 0; o.steps = null; state.says = steps === FINISH ? 'They are out of breath. You can hear it' : 'Now you. Knock on their toes'; });
    };
    // A pause after two knocks or more, and they answer; and with three together, the big finish.
    if (!state.dancing && f.held && o.heard.length > 1 && f.t - state.last > 1.1) {
      const from = o.heard[0][0];
      const quick = o.heard.length >= 3 && o.heard.at(-1)[0] - o.heard.at(-3)[0] < 0.75;
      if (quick || state.n % 4 === 3) o.dance(FINISH, 'The big finish');
      else {
        const back = o.heard.map(([t, w]) => [t - from, w, 't', 0.7]);
        const end = back.at(-1)[0];
        o.echo = [...back, [end + 0.4, 0, 'h', 0.5], [end + 0.52, 1, 'h', 0.5], [end + 0.64, 0, 't', 0.5], [end + 0.86, 1, 't', 1], [end + 0.86, 0, 'h', 1]];
        o.dance(o.echo, 'That is what you did. And that is what you should have done');
      }
    } else if (!state.dancing && o.heard.length === 1 && f.t - state.last > 4) { o.heard = []; state.says = 'Two knocks at least. It takes two of them'; }
    if (o.steps && state.dancing && f.t > state.dancing) {
      const t = f.t - state.dancing;
      o.steps.forEach(([at, which, how, high], k) => { if (k <= o.done) return; if (t >= at) { o.done = k; f.say('tap', how === 't', which, Math.min(1, 0.5 + high * 0.4)); Object.assign(o.shoes[which], { hit: f.t, toe: how === 't', high, knocked: false }); } });
    }
    o.shoes.forEach((shoe, k) => {
      // Up before the beat and down on it: each reads its own next step.
      let lift = 0, pitch = 0;
      if (o.steps && state.dancing) {
        const t = f.t - state.dancing;
        const next = o.steps.find(([at, which]) => which === k && at > t);
        if (next) { const lead = clamp(1 - (next[0] - t) / 0.2); const arc = Math.sin(lead * Math.PI); lift = arc * 0.017 * next[3]; pitch = (next[2] === 't' ? -1 : 1) * Math.sin(lead * Math.PI * 0.86) * 0.42 * Math.min(1.1, next[3] + 0.3); }
        shoe.place.position.x = shoe.s * (0.034 + 0.007 * Math.sin(t * 7.1)) + 0.006 * Math.sin(t * 3.57);
        shoe.place.rotation.y = shoe.yaw + 0.24 * Math.sin(t * 7.1 + k * Math.PI);
      } else { shoe.place.position.x += (shoe.s * 0.034 - shoe.place.position.x) * Math.min(1, f.dt * 6); shoe.place.rotation.y += (shoe.yaw - shoe.place.rotation.y) * Math.min(1, f.dt * 6); }
      const since = f.t - shoe.hit;
      if (shoe.knocked && since < 0.24) { const q = Math.sin((since / 0.24) * Math.PI); pitch -= 0.26 * q; lift += 0.002 * q; }
      // Left alone and listened to, a toe begins to go.
      if (!state.dancing && f.held && state.n && k === (Math.floor(f.t / 6) % 2) && f.t % 6 < 1.2) pitch -= 0.1 * Math.max(0, Math.sin(f.t * 12));
      shoe.shoe.rotation.x = pitch;
      shoe.shoe.position.set(0, lift + Math.abs(Math.sin(pitch)) * (pitch < 0 ? 0.058 : 0.05), 0);
      shoe.bow.rotation.x = 0.35 + lift * 14 * Math.sin(f.t * 30) * 0.3;
    });
  },
  left(f) { const { state, own: o } = f; for (const n of [...f.tracks.keys()]) if (n.startsWith('after-')) f.forget(n); Object.assign(state, { dancing: 0, says: undefined }); o.steps = null; o.heard = []; },
  sketch(pen, x, y, s, h) {
    for (const [dx, dy] of [[-0.13, -0.04], [0.11, 0.08]]) {
      h.curve([[x + dx * s - s * 0.21, y + dy * s - s * 0.06], [x + dx * s - s * 0.21, y + dy * s + s * 0.1], [x + dx * s + s * 0.2, y + dy * s + s * 0.11], [x + dx * s + s * 0.22, y + dy * s + s * 0.04], [x + dx * s + s * 0.08, y + dy * s - s * 0.03], [x + dx * s, y + dy * s + s * 0.01], [x + dx * s - s * 0.21, y + dy * s - s * 0.06]]);
      h.curve([[x + dx * s + s * 0.03, y + dy * s - s * 0.02], [x + dx * s - s * 0.04, y + dy * s - s * 0.12], [x + dx * s + s * 0.03, y + dy * s - s * 0.03], [x + dx * s + s * 0.12, y + dy * s - s * 0.12], [x + dx * s + s * 0.04, y + dy * s - s * 0.02]], 1.2);
      h.line([x + dx * s - s * 0.2, y + dy * s + s * 0.13], [x + dx * s - s * 0.1, y + dy * s + s * 0.13]);
    }
    for (let k = 0; k < 3; k += 1) h.curve([[x - s * (0.3 - 0.06 * k), y + s * (0.24 + 0.03 * k)], [x - s * (0.24 - 0.06 * k), y + s * (0.27 + 0.03 * k)]], 1);
  },
};
