// A lonely seed pod from very far away: papery petals shut round a small light, six centimetres tall.
// First click: it unfurls and lifts. Second: it drifts to whoever is there, and warms from blue to gold.
// Third: hundreds of its family blow in, swirl round it like bells, and go; it settles, and stays gold
// until the next visit. Late at night it breathes slowly, asleep.
import { THREE, canvasTex, clamp, mix, ease, back, bump, hash, TAU, LOW, mat, lit, lathe, put, group, shade, halo, motes, clockwork, spring, sounds } from './craft.js';

const N = LOW ? 120 : 320;
const COLD = new THREE.Color('#6FB4FF');
const WHITE = new THREE.Color('#FFFFFF');
const GOLD = new THREE.Color('#FFB648');

// One petal, growing up from its foot, cupped and drawn in at the tip.
function petal(long, wide, belly) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [u, v] = [p.getX(i) * 2, p.getY(i) + 0.5];
    const w = wide * (0.16 * (1 - v) + Math.sin(Math.PI * v ** 0.8) ** 0.8);
    const frill = 0.0007 * Math.sin(v * 21 + u * 2) * u * u;
    p.setXYZ(i, u * w, v * long - 0.002 * u * u * v, belly * Math.sin(Math.PI * v ** 0.85) - u * u * w * 0.42 + frill);
  }
  g.computeVertexNormals();
  return g;
}

// Papery skin with a midrib and veins that branch to the edge.
const veins = (ground, ink) => canvasTex(256, 512, (pen, w, h) => {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, ground[0]);
  g.addColorStop(1, ground[1]);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = ink;
  pen.lineCap = 'round';
  const line = (width, x0, y0, x1, y1, x2, y2) => { pen.lineWidth = width; pen.beginPath(); pen.moveTo(x0, y0); pen.quadraticCurveTo(x1, y1, x2, y2); pen.stroke(); };
  line(6, w / 2, h, w / 2 + 4, h / 2, w / 2, 8);
  for (let k = 0; k < 13; k += 1) for (const s of [-1, 1]) {
    const y = h * (0.97 - k * 0.07);
    line(2.4, w / 2, y, w / 2 + s * w * 0.2, y - 46, w / 2 + s * w * 0.5, y - 62 - 14 * hash(k));
    line(1, w / 2 + s * w * 0.2, y - 34, w / 2 + s * w * 0.3, y - 66, w / 2 + s * w * 0.42, y - 92);
  }
});

export default {
  id: 'isolus', area: 'bedroom', place: 'on the round table by the bed', line: 'Far from home. Rather likes company',
  build() {
    const root = new THREE.Group();
    const under = shade(root, 0.024, 0.024, 0.55);
    const pod = group(root);
    const skin = mat('#B8A496', { rough: 0.72, side: THREE.DoubleSide, map: veins(['#F3E4CC', '#B99AAE'], 'rgba(112,66,92,0.6)'), glow: '#6FB4FF', power: 0.1 });
    skin.emissiveMap = veins(['#3A3A3A', '#8A8A8A'], 'rgba(255,255,255,0.95)');
    const husk = mat('#7A6A4C', { rough: 0.8 });
    put(pod, lathe([[0, 0], [0.006, 0.0006], [0.0105, 0.004], [0.0095, 0.0085], [0.006, 0.011], [0, 0.0115]], 36), husk);
    const petals = [];
    [[6, 0.053, 0.0135, 0.0125, 0], [7, 0.057, 0.015, 0.015, 0.4]].forEach(([n, long, wide, belly, off], ring) => {
      const shape = petal(long, wide, belly);
      for (let k = 0; k < n; k += 1) {
        const foot = group(pod, [0, 0.0055, 0], [0, (k / n) * TAU + off, 0]);
        petals.push({ hinge: put(foot, shape, skin, [0, 0, 0.004 + ring * 0.0025]), ring, k });
      }
    });
    // The light, on a thread, with fine stamens round it.
    const flame = lit('#FFFFFF');
    const heart = put(pod, new THREE.SphereGeometry(0.0062, 32, 20), flame, [0, 0.026, 0]);
    put(pod, new THREE.CylinderGeometry(0.0005, 0.0011, 0.018, 12), husk, [0, 0.016, 0]);
    const glow = halo(pod, '#6FB4FF', 0.13, [0, 0.027, 0], 0.4);
    const kin = motes(root, N, '#FFD27A');
    const play = clockwork();
    const open = spring(0, 7, 0.42);
    const s = { step: 0, lift: 0, near: 0, warm: 0, swarm: -1, last: null, hum: 0 };
    const spot = new THREE.Vector3();
    const want = new THREE.Vector3();
    const tint = new THREE.Color();
    return {
      group: root,
      line: () => ['Far from home. Rather likes company', 'It is looking for somewhere warm', 'Listen. It has told the others', 'Four billion, and they all came'][s.step],
      click(part, ctx) {
        if (play.busy) return;
        if (s.step === 0 || s.step === 3) {
          s.step = 1;
          open.to = 1;
          sounds.air(900, { to: 2600, len: 0.7, level: 0.03 });
          sounds.tone(220, { to: 330, len: 2.2, level: 0.04, attack: 0.5, vib: [5, 3] });
          const from = s.lift;
          play.go(0.35, (p) => { pod.scale.y = 1 - 0.1 * bump(p); });
          play.go(1.7, (p) => { s.lift = mix(from, 1, back(ease(p))); }, 0.35);
        } else if (s.step === 1) {
          s.step = 2;
          const warm = s.warm;
          play.go(2.4, (p) => { s.near = ease(p); });
          play.go(1.6, (p) => { s.warm = Math.max(warm, ease(p)); }, 1.5);
          [[220, 0], [277.2, 1.5], [329.6, 1.9], [440, 2.3]].forEach(([f, at]) => sounds.tone(f, { at, len: 3.8 - at * 0.6, level: 0.03, attack: 0.5, vib: [4.5, 1.5] }));
        } else {
          s.step = 3;
          play.go(5.2, (p) => { s.swarm = p < 1 ? p : -1; });
          for (let k = 0; k < 34; k += 1) sounds.struck(880 * 2 ** ([0, 4, 7, 9, 12, 16][Math.floor(hash(k) * 6)] / 12), { at: 0.3 + 4.2 * hash(k * 3.1), len: 0.5, level: 0.012, of: 'glass' });
          play.go(2.2, (p) => { s.lift = 1 - ease(p); s.near = 1 - ease(p); }, 4.4);
          play.at(4.8, () => { open.to = 0.32; });
          play.at(6.5, () => { for (const [f, at] of [[440, 0], [554.4, 0.09], [659.3, 0.18]]) sounds.struck(f, { at, len: 1.4, level: 0.03, of: 'glass' }); });
        }
      },
      frame(t, dt, ctx) {
        // A long gap in its time is a new visit: alone again, shut and blue.
        if (s.last !== null && t - s.last > 20) { play.clear(); Object.assign(s, { step: 0, lift: 0, near: 0, warm: 0, swarm: -1 }); open.to = 0; }
        s.last = t;
        play.tick(t);
        const asleep = (ctx.hour >= 21 || ctx.hour < 6) && s.lift < 0.01;
        const breath = asleep ? 0.5 + 0.5 * Math.sin(t * 0.9) : 0.5 + 0.5 * Math.sin(t * 2.1);
        const o = open.tick(dt) + (asleep ? 0.05 * breath : 0.015 * breath);
        for (const { hinge, ring, k } of petals) hinge.rotation.x = -0.1 + o * (ring ? mix(0.8, 1.25, clamp(s.lift)) : 0.6) + 0.03 * s.lift * Math.sin(t * 1.6 + k * 1.7 + ring);
        // As far as arm's length from the eye, never further than a metre from its table.
        spot.set(0, 0.25 * s.lift, 0);
        if (ctx.eye) {
          want.copy(ctx.eye).sub(spot);
          const far = want.length();
          spot.addScaledVector(want.normalize(), s.near * clamp(far - 0.45, 0, 1));
        }
        spot.y = Math.max(0, spot.y + 0.006 * s.lift * Math.sin(t * 1.3));
        pod.position.copy(spot);
        pod.rotation.set(0.05 * s.lift * Math.sin(t * 0.9), 0.35 * s.lift * Math.sin(t * 0.35), 0.06 * s.lift * Math.sin(t * 1.1));
        under.material.opacity = 0.55 * (1 - 0.8 * clamp(s.lift));
        const power = asleep ? 0.3 + 0.35 * breath : 0.6 + 0.12 * breath + 0.35 * clamp(s.lift);
        tint.copy(COLD).lerp(GOLD, s.warm);
        flame.color.copy(tint).lerp(WHITE, 0.6).multiplyScalar(0.8 + power);
        skin.emissive.copy(tint);
        skin.emissiveIntensity = 0.95 * power;
        glow.material.color.copy(tint);
        glow.material.opacity = 0.5 * power;
        heart.scale.setScalar(0.92 + 0.12 * breath);
        // The family: out of nowhere, round and round, and away.
        kin.points.visible = s.swarm >= 0;
        if (s.swarm >= 0) {
          for (let k = 0; k < N; k += 1) {
            const p = clamp(s.swarm * 1.3 - 0.3 * hash(k * 5.3));
            const [come, go] = [ease(clamp(p / 0.3)), ease(clamp((p - 0.72) / 0.28))];
            const r = 0.045 + 0.075 * hash(k * 2.3) + 0.45 * (1 - come) + 0.5 * go;
            const a = hash(k) * TAU + p * (9 + 7 * hash(k * 7.7));
            const y = (hash(k * 3.7) - 0.5) * 0.17 + 0.012 * Math.sin(t * 5 + k) + 0.25 * go;
            kin.set(k, spot.x + Math.sin(a) * r, Math.max(0.004, spot.y + 0.03 + y), spot.z + Math.cos(a) * r, 0.004 + 0.005 * hash(k * 9.1), bump(p) ** 0.5 * (0.65 + 0.35 * Math.sin(t * 11 + k * 2)));
          }
          kin.done();
        }
      },
    };
  },
};
