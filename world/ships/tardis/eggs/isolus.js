// A lonely seed pod from very far away: papery petals wound shut round a small light, six centimetres tall.
// First click: it draws breath, unwinds ring by ring, and lifts. Second: it drifts to whoever is there,
// bows its face to them, and warms from blue to gold. Third: hundreds of its family blow in, swirl round
// it like bells, press close, and go; all but one, which keeps it company until the next visit.
// Late at night it breathes slowly, asleep.
import { THREE, canvasTex, clamp, mix, ease, back, bump, hash, TAU, LOW, mat, lit, lathe, put, group, join, shade, halo, motes, clockwork, sounds } from './craft.js';

const N = LOW ? 110 : 260;
const COLD = new THREE.Color('#5AA6FF');
const WHITE = new THREE.Color('#FFFFFF');
const GOLD = new THREE.Color('#FFA938');
const UP = new THREE.Vector3(0, 1, 0);

// How a petal narrows from its foot to its point.
const outline = (v) => 0.2 * (1 - v) ** 2 + Math.max(0, Math.sin(Math.PI * v ** 0.8)) ** mix(0.6, 1.2, v);
// The bud's own profile, which every ring follows, one skin over the next: full below, drawn out to a spire.
const TALL = 0.0545;
const bud = (h) => 0.0036 * (1 - h) + 0.0008 + 0.0112 * Math.max(0, Math.sin(Math.PI * h ** 0.7)) ** mix(0.7, 1.45, h);

// One petal in two shapes: wound round the bud with its neighbours, one edge over and one under; and
// open, arched out from the foot with its tip curling over. The mesh goes from one to the other.
function petal({ reach = 1, over = 0, half, long, wide, from, bend, curl, fine = LOW ? [6, 10] : [10, 18] }) {
  const [across, along] = fine;
  const g = new THREE.PlaneGeometry(1, 1, across, along);
  const p = g.attributes.position;
  const wound = new Float32Array(p.count * 3);
  const spread = new Float32Array(p.count * 3);
  // The open petal's spine, walked from the foot.
  const spine = [[0.0045, 0.0055, from]];
  for (let k = 1; k <= along; k += 1) {
    const v = k / along;
    const a = from + bend * v + curl * v ** 4;
    const [r, y] = spine[k - 1];
    spine.push([r + Math.sin(a) * (long / along), y + Math.cos(a) * (long / along), a]);
  }
  for (let i = 0; i < p.count; i += 1) {
    const [u, v] = [p.getX(i) * 2, p.getY(i) + 0.5];
    const w = outline(v);
    const h = v * reach;
    const phi = u * half * Math.min(1, w) + 1.15 * h;
    const frill = Math.abs(u) ** 3 * Math.sin(v * 19 + u * 2);
    const r = bud(h) + over * (1 - 0.55 * h) + u * 0.0008 * (1 - 0.7 * h) + 0.0002 * frill;
    wound.set([Math.sin(phi) * r, 0.005 + TALL * h, Math.cos(phi) * r], i * 3);
    const [sr, sy, a] = spine[Math.round(v * along)];
    const cup = wide * w * (0.42 * u * u - 0.1 * (1 - Math.min(1, Math.abs(u) * 6))) + 0.0011 * frill;
    spread.set([u * wide * w, sy + Math.sin(a) * cup, sr - Math.cos(a) * cup], i * 3);
  }
  const normals = (array) => { g.setAttribute('position', new THREE.BufferAttribute(array, 3)); g.computeVertexNormals(); return g.attributes.normal.clone(); };
  const [n1, n0] = [normals(spread), normals(wound)];
  g.setAttribute('normal', n0);
  g.morphAttributes.position = [new THREE.BufferAttribute(spread, 3)];
  g.morphAttributes.normal = [n1];
  return g;
}

// Papery skin: long veins that run from foot to point and fork, a dried rim, a few freckles.
const veins = (ground, ink, rim, freckle) => canvasTex(256, 512, (pen, w, h) => {
  const g = pen.createLinearGradient(0, 0, 0, h);
  ground.forEach(([at, c]) => g.addColorStop(at, c));
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (const [x, s] of [[0, 1], [w, -1]]) {
    const e = pen.createLinearGradient(x, 0, x + s * 26, 0);
    e.addColorStop(0, rim);
    e.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = e;
    pen.fillRect(Math.min(x, x + s * 26), 0, 26, h);
  }
  pen.fillStyle = freckle;
  for (let k = 0; k < 70; k += 1) { pen.beginPath(); pen.arc(hash(k * 1.7) * w, h * (0.35 + 0.6 * hash(k * 3.3)), 0.8 + 1.7 * hash(k * 5.1), 0, TAU); pen.fill(); }
  pen.strokeStyle = ink;
  pen.lineCap = 'round';
  const line = (width, x0, y0, x1, y1, x2, y2) => { pen.lineWidth = width; pen.beginPath(); pen.moveTo(x0, y0); pen.quadraticCurveTo(x1, y1, x2, y2); pen.stroke(); };
  line(7, w / 2, h, w / 2 + 3, h / 2, w / 2, 0);
  for (const s of [-1, 1]) for (let k = 1; k < 6; k += 1) {
    const x = w / 2 + s * k * w * 0.088;
    line(3.4 - 0.35 * k, w / 2 + s * k * 5, h, x + s * 10, h * 0.62, x, h * (0.04 + 0.05 * k));
    for (let j = 0; j < 5; j += 1) { const y = h * (0.78 - 0.13 * j - 0.03 * hash(k + j)); line(1.3, x - s * 2, y, x + s * 8, y - 22, x + s * 21, y - 44); }
  }
});

const RINGS = [
  { n: 5, turn: 0, reach: 1, over: 0, half: 1.05, long: 0.031, wide: 0.0078, from: 0.5, bend: 0.55, curl: 0.5 },
  { n: 6, turn: 0.5, reach: 0.94, over: 0.0017, half: 0.88, long: 0.047, wide: 0.0104, from: 0.72, bend: 0.65, curl: 0.7 },
  { n: 7, turn: 0.2, reach: 0.76, over: 0.0034, half: 0.7, long: 0.052, wide: 0.0104, from: 1.05, bend: 0.6, curl: 1.15 },
];

export default {
  id: 'isolus', area: 'bedroom', place: 'on the round table by the bed', line: 'Far from home. Rather likes company',
  build() {
    const root = new THREE.Group();
    const under = shade(root, 0.02, 0.02, 0.6);
    const pod = group(root);
    const skin = mat('#75668A', { rough: 0.78, shine: 0.5, side: THREE.DoubleSide, map: veins([[0, '#F6E2C4'], [0.45, '#E6CFD2'], [1, '#8E78A6']], 'rgba(92,52,92,0.55)', 'rgba(120,76,40,0.75)', 'rgba(110,60,80,0.35)'), glow: '#5AA6FF', power: 0.1 });
    // Its own light shows through: strongest where the heart is, and all along the veins.
    skin.emissiveMap = veins([[0, '#2A2A2A'], [0.3, '#4A4A4A'], [0.6, '#B0B0B0'], [0.8, '#8A8A8A'], [1, '#2C2C2C']], 'rgba(255,255,255,0.8)', 'rgba(0,0,0,0.8)', 'rgba(0,0,0,0.3)');
    const husk = mat('#4A5232', { rough: 0.85, shine: 0.5, side: THREE.DoubleSide, map: skin.map });
    if (LOW) husk.emissive.copy(husk.color).multiplyScalar(0.3);
    // What it stands on: a ribbed cup with seven dry sepals spread on the table like a star.
    const sepal = petal({ half: 0.5, long: 0.018, wide: 0.0046, from: 1.25, bend: 1.05, curl: -0.95, fine: [6, 12] });
    const lie = sepal.morphAttributes.position[0];
    for (let i = 0; i < lie.count; i += 1) lie.setY(i, Math.max(0.0005, lie.getY(i)));
    sepal.setAttribute('position', sepal.morphAttributes.position[0]);
    sepal.setAttribute('normal', sepal.morphAttributes.normal[0]);
    sepal.morphAttributes = {};
    const cup = lathe([[0, 0.001], [0.0028, 0.0014], [0.0052, 0.0042], [0.0058, 0.0072], [0.004, 0.0094], [0, 0.01]], 40, 3);
    const c = cup.attributes.position;
    for (let i = 0; i < c.count; i += 1) { const k = 1 + 0.07 * Math.cos(Math.atan2(c.getX(i), c.getZ(i)) * 10); c.setX(i, c.getX(i) * k); c.setZ(i, c.getZ(i) * k); }
    cup.computeVertexNormals();
    put(pod, join([cup, ...[0, 1, 2, 3, 4, 5, 6].map((k) => sepal.clone().rotateY((k / 7) * TAU + 0.3 + 0.12 * hash(k)))]), husk);
    const petals = [];
    RINGS.forEach((o, ring) => {
      const shape = petal(o);
      for (let k = 0; k < o.n; k += 1) {
        const mesh = put(pod, shape, skin, [0, 0, 0], [0, ((k + o.turn) / o.n) * TAU, 0], [1, 1 - 0.05 * hash(k * 3.7 + ring), 1]);
        mesh.updateMorphTargets();
        petals.push({ mesh, ring, k, lag: (2 - ring) * 0.2 + 0.12 * hash(k * 5.9 + ring) });
      }
    });
    // The light on its stalk, and fine threads round it, each with a bead of light at its end.
    const flame = lit('#FFFFFF', 1, { map: canvasTex(128, 64, (pen, w, h) => {
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, h);
      pen.lineWidth = 2.5;
      for (let k = 0; k < 16; k += 1) { pen.strokeStyle = 'rgba(70,60,90,' + (0.25 + 0.3 * hash(k)) + ')'; pen.beginPath(); pen.moveTo(k * 8, 0); pen.bezierCurveTo(k * 8 + 16, h * 0.3, k * 8 - 10, h * 0.6, k * 8 + 6, h); pen.stroke(); }
    }) });
    const heart = put(pod, new THREE.SphereGeometry(0.0041, 28, 18), flame, [0, 0.0235, 0]);
    const threads = [];
    const beads = [];
    for (let k = 0; k < 13; k += 1) {
      const [a, far, y] = [k * 2.4, 0.007 + 0.007 * hash(k * 2.1), 0.026 + 0.011 * hash(k * 4.3)];
      const end = new THREE.Vector3(Math.sin(a) * far, y, Math.cos(a) * far);
      threads.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.sin(a) * 0.002, 0.009, Math.cos(a) * 0.002), new THREE.Vector3(end.x * 0.45, y * 0.9, end.z * 0.45), end), 8, 0.00022, 5));
      beads.push(new THREE.SphereGeometry(0.00085, 8, 6).translate(end.x, end.y, end.z));
    }
    threads.push(new THREE.CylinderGeometry(0.0006, 0.0014, 0.013, 12).translate(0, 0.0145, 0));
    const crown = group(pod);
    const thread = mat('#D8C6B0', { rough: 0.6, glow: '#5AA6FF', power: 0.3 });
    put(crown, join(threads), thread);
    const bead = lit('#FFFFFF');
    put(crown, join(beads), bead);
    const core = halo(pod, '#5AA6FF', 0.034, [0, 0.0235, 0], 0.9);
    const glow = halo(pod, '#5AA6FF', 0.066, [0, 0.034, 0], 0.4);

    // The family: each a five-petalled speck with a light in it.
    const star = [];
    for (let k = 0; k < 5; k += 1) star.push(new THREE.PlaneGeometry(0.71, 0.71).rotateZ(Math.PI / 4).scale(0.52, 1, 1).translate(0, 0.52, 0).rotateX(0.4).rotateZ((k / 5) * TAU));
    const kin = new THREE.InstancedMesh(join(star), lit('#FFC060', 0.85, { side: THREE.DoubleSide }), N);
    kin.frustumCulled = false;
    kin.raycast = () => {};
    root.add(kin);
    const sparks = motes(root, N, '#FFC868');
    const one = new THREE.Object3D();
    for (let k = 0; k < N; k += 1) kin.setMatrixAt(k, one.matrix.makeScale(0, 0, 0));

    const play = clockwork();
    const s = { step: 0, open: 0, lift: 0, near: 0, warm: 0, spin: 0, cup: 0, swarm: -1, hug: 0, stay: 0, last: null };
    const fresh = { ...s };
    const spot = new THREE.Vector3();
    const want = new THREE.Vector3();
    const axis = new THREE.Vector3(1, 0, 0);
    const lean = new THREE.Quaternion();
    const tint = new THREE.Color();
    return {
      group: root,
      line: () => ['Far from home. Rather likes company', 'It is looking for somewhere warm', 'Listen. It has told the others', 'They all came. One of them stayed'][s.step],
      click(part, ctx) {
        if (play.busy) return;
        if (s.step === 0 || s.step === 3) {
          s.step = 1;
          const [open, spin, cup] = [s.open, s.spin, s.cup];
          // A breath in, then ring after ring lets go, then up.
          play.go(0.4, (p) => { const k = bump(p); pod.scale.set(1 + 0.05 * k, 1 - 0.09 * k, 1 + 0.05 * k); });
          play.go(1.9, (p) => { s.open = mix(open, 1, p); s.cup = cup * (1 - ease(p)); }, 0.3);
          play.go(1.9, (p) => { s.lift = ease(p); s.spin = spin + 2.2 * ease(p); }, 0.85);
          sounds.air(700, { to: 1500, len: 0.4, level: 0.02 });
          for (let k = 0; k < 7; k += 1) sounds.air(2400 + 900 * hash(k), { at: 0.35 + 0.17 * k, to: 3600, len: 0.12, level: 0.014 });
          sounds.tone(220, { at: 0.8, to: 330, len: 2.4, level: 0.04, attack: 0.5, vib: [5, 3] });
        } else if (s.step === 1) {
          s.step = 2;
          const [warm, spin] = [s.warm, s.spin];
          play.go(2.6, (p) => { s.near = ease(p); s.spin = spin + 1.2 * ease(p); });
          play.go(1.8, (p) => { s.warm = Math.max(warm, ease(p)); }, 1.6);
          [[220, 0], [277.2, 1.6], [329.6, 2], [440, 2.4]].forEach(([f, at]) => sounds.tone(f, { at, len: 3.8 - at * 0.6, level: 0.03, attack: 0.5, vib: [4.5, 1.5] }));
        } else {
          s.step = 3;
          const spin = s.spin;
          play.go(6, (p) => { s.swarm = p < 1 ? p : -1; });
          play.go(1.5, (p) => { s.hug = bump(p); }, 2.7);
          play.go(4.4, (p) => { s.spin = spin + 5 * ease(p); }, 0.6);
          play.go(1.2, (p) => { s.stay = Math.max(s.stay, ease(p)); }, 4.4);
          for (let k = 0; k < 36; k += 1) sounds.struck(880 * 2 ** ([0, 4, 7, 9, 12, 16][Math.floor(hash(k) * 6)] / 12), { at: 0.4 + 4.3 * hash(k * 3.1), len: 0.5, level: 0.012, of: 'glass' });
          for (const f of [220, 277.2, 329.6]) sounds.tone(f, { at: 2.8, len: 1.8, level: 0.022, attack: 0.5, vib: [4.5, 1.5] });
          play.go(2.4, (p) => { s.lift = 1 - ease(p); s.near = 1 - ease(p); }, 5);
          play.go(2.2, (p) => { s.cup = ease(p); }, 5.3);
          play.at(7.3, () => { for (const [f, at] of [[440, 0], [554.4, 0.09], [659.3, 0.18]]) sounds.struck(f, { at, len: 1.4, level: 0.03, of: 'glass' }); });
        }
      },
      frame(t, dt, ctx) {
        // A long gap in its time is a new visit: alone again, shut and blue.
        if (s.last !== null && t - s.last > 20) { play.clear(); Object.assign(s, fresh); pod.scale.setScalar(1); }
        s.last = t;
        play.tick(t);
        const up = clamp(s.lift);
        const asleep = (ctx.hour >= 21 || ctx.hour < 6) && up < 0.01;
        const breath = asleep ? 0.5 + 0.5 * Math.sin(t * 0.9) : 0.5 + 0.5 * Math.sin(t * 2.1);
        // The outer ring goes first, a little past its place and home; each petal in its own time.
        for (const { mesh, ring, k, lag } of petals) {
          const p = clamp((s.open - lag * 0.8) / 0.55);
          const stir = (0.012 + 0.03 * up) * Math.sin(t * 1.6 + k * 1.7 + ring) + (asleep ? 0.05 : 0.015) * breath;
          mesh.morphTargetInfluences[0] = Math.max(0, mix(ease(p), back(p), 0.4) * mix(1, 0.42 + 0.07 * ring, s.cup) + stir - 0.16 * s.hug);
        }
        crown.scale.set(mix(0.4, 1, clamp(s.open * 1.4 - 0.3)), 1, mix(0.4, 1, clamp(s.open * 1.4 - 0.3)));
        // As far as arm's length from the eye, never further than a metre from its table.
        spot.set(0, 0.25 * s.lift, 0);
        if (ctx.eye) {
          want.copy(ctx.eye).sub(spot);
          const far = want.length();
          const flat = Math.hypot(want.x, want.z);
          if (flat > 0.01) axis.set(want.z / flat, 0, -want.x / flat);
          spot.addScaledVector(want.normalize(), s.near * clamp(far - 0.45, 0, 1));
        }
        spot.y = Math.max(0, spot.y + 0.006 * up * Math.sin(t * 1.3));
        pod.position.copy(spot);
        // Shy at first, it only leans; close by, it shows its face.
        lean.setFromAxisAngle(axis, up * (0.3 + 0.55 * clamp(s.near) + 0.05 * Math.sin(t * 0.9)));
        pod.quaternion.setFromAxisAngle(UP, s.spin + 0.2 * up * Math.sin(t * 0.35)).premultiply(lean);
        under.material.opacity = 0.6 * (1 - 0.85 * up);
        const power = (asleep ? 0.45 + 0.4 * breath : 0.75 + 0.12 * breath + 0.1 * up) + 0.35 * s.hug;
        tint.copy(COLD).lerp(GOLD, s.warm);
        flame.color.copy(tint).lerp(WHITE, 0.5).multiplyScalar(0.5 + 0.7 * power);
        bead.color.copy(tint).lerp(WHITE, 0.35).multiplyScalar(0.6 + power);
        thread.emissive.copy(tint);
        skin.emissive.copy(tint);
        skin.emissiveIntensity = 1.25 * power;
        core.material.color.copy(tint);
        core.material.opacity = 0.85 * power;
        glow.scale.setScalar(mix(0.066, 0.15, up));
        glow.material.color.copy(tint);
        glow.material.opacity = 0.42 * power;
        heart.rotation.y = t * 0.5;
        heart.scale.setScalar(0.92 + 0.12 * breath + 0.2 * s.hug);
        // Out of nowhere, round and round, close, and away. The first of them stays.
        const some = s.swarm >= 0 || s.stay > 0;
        kin.visible = some;
        sparks.points.visible = some;
        if (!some) return;
        for (let k = 0; k < N; k += 1) {
          const p = s.swarm < 0 ? 0 : clamp(s.swarm * 1.25 - 0.25 * hash(k * 5.3));
          const [come, go] = [ease(clamp(p / 0.32)), ease(clamp((p - 0.72) / 0.28))];
          const lane = k % 3;
          let r = (0.075 + 0.022 * lane + 0.02 * hash(k * 2.3)) * (1 - 0.3 * s.hug) + 0.5 * (1 - come) + 0.55 * go;
          let a = hash(k) * TAU + p * (10 + 2.5 * lane + 2 * hash(k * 7.7));
          // Three slanting streams that cross round it.
          let y = Math.sin(a + lane * 2.1) * r * 0.42 + 0.018 * (hash(k * 3.7) - 0.5) + 0.3 * go * go;
          let size = 0.0022 + 0.0024 * hash(k * 9.1);
          let show = bump(p) ** 0.4;
          if (k === 0 && s.stay > 0) {
            a = mix(a, t * 0.55, s.stay);
            r = mix(r, 0.044, s.stay);
            y = mix(y, 0.012 + 0.006 * Math.sin(t * 1.7), s.stay);
            size = 0.0044;
            show = Math.max(show, s.stay);
          }
          one.position.set(spot.x + Math.sin(a) * r, Math.max(0.004, spot.y + 0.025 + y), spot.z + Math.cos(a) * r);
          one.rotation.set(t * 1.3 + k, a, t * 2 + k * 2);
          one.scale.setScalar(Math.max(1e-6, size * show));
          one.updateMatrix();
          kin.setMatrixAt(k, one.matrix);
          sparks.set(k, one.position.x, one.position.y, one.position.z, size * 2.6, show * (0.5 + 0.3 * Math.sin(t * 9 + k * 2)));
        }
        kin.instanceMatrix.needsUpdate = true;
        sparks.done();
      },
    };
  },
};
