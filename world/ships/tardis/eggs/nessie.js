// A small lake monster that has moved into the pool. At rest it is two low humps, like a toy somebody
// left floating. Touched, a long neck shoots up to see who that was, and it all goes under with a gulp and
// comes up a little way off, two humps, as if nothing had happened; touched again, a line of bubbles sets out for the owner and a long neck comes up in a tartan
// ribbon, looks at them, and blinks; a third time it takes a breath, squirts a neat arc of water and
// goes down with great dignity, tail last. Then it is two humps again.
import { THREE, mat, glass, lathe, put, group, shade, motes, clockwork, spring, sounds, canvasTex, reliefOf, tiled, cloud, disc, cut, bar, hash, mix, ease, bump, clamp, crew, TAU } from './craft.js';

const RINGS = 96;                                   // rings of hide along it
const SIDES = 24;
// How thick it is from the tip of its tail to the back of its head, and the ways it can lie: the places
// its spine goes through, forward and up.
const THICK = [0.0012, 0.0075, 0.018, 0.0285, 0.027, 0.032, 0.03, 0.0235, 0.0175, 0.0148, 0.0136];
const HEAD = 1.35;                                  // how much larger its head is than it was first cut
const LIES = {
  rest: [[-0.215, -0.05], [-0.165, -0.05], [-0.115, -0.034], [-0.062, 0.01], [-0.004, -0.05], [0.06, 0.017], [0.122, -0.045], [0.155, -0.075], [0.185, -0.1], [0.21, -0.115], [0.235, -0.12]],
  under: [[-0.24, -0.15], [-0.185, -0.152], [-0.13, -0.15], [-0.07, -0.145], [-0.01, -0.15], [0.05, -0.145], [0.105, -0.15], [0.15, -0.152], [0.19, -0.15], [0.225, -0.148], [0.26, -0.145]],
  up: [[-0.215, -0.012], [-0.17, -0.03], [-0.12, -0.036], [-0.07, 0.006], [-0.016, -0.05], [0.04, 0.012], [0.092, -0.03], [0.124, 0.036], [0.119, 0.118], [0.119, 0.196], [0.143, 0.262]],
  breath: [[-0.215, -0.02], [-0.17, -0.034], [-0.12, -0.036], [-0.07, 0.01], [-0.016, -0.048], [0.036, 0.018], [0.086, -0.022], [0.114, 0.05], [0.102, 0.134], [0.1, 0.214], [0.122, 0.282]],
  tail: [[-0.092, 0.118], [-0.137, 0.118], [-0.146, 0.05], [-0.112, -0.045], [-0.05, -0.12], [0.01, -0.15], [0.07, -0.16], [0.12, -0.16], [0.16, -0.155], [0.2, -0.15], [0.235, -0.145]],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A picture that repeats, or none where the ship is drawn plainly.
const rolled = (texture) => (texture ? tiled(texture) : null);
// Wet hide: moss and slate in clouds, pale freckles, pebbled like a toad's back.
function hides() {
  const map = tiled(canvasTex(384, 384, (pen, w, h) => {
    pen.fillStyle = '#6E8E78';
    pen.fillRect(0, 0, w, h);
    cloud(pen, w, h, 46, 'rgba(38,54,48,', 0.6, 3);
    cloud(pen, w, h, 30, 'rgba(140,176,116,', 0.45, 8);
    for (let k = 0; k < 420; k += 1) {
      pen.fillStyle = (k % 3 ? 'rgba(28,42,38,' : 'rgba(178,192,150,') + (0.12 + 0.3 * hash(k * 2.3)) + ')';
      disc(pen, hash(k * 1.7) * w, hash(k * 3.9) * h, 1 + 4.5 * hash(k * 5.3) ** 3);
    }
  }));
  const relief = rolled(reliefOf(256, 256, (pen, w, h) => {
    pen.fillStyle = '#707070';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 560; k += 1) {
      const [x, y, r] = [hash(k * 1.9) * w, hash(k * 4.1) * h, 2.5 + 4.5 * hash(k * 6.7)];
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(215,215,215,0.55)');
      g.addColorStop(1, 'rgba(110,110,110,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, 1.6));
  const o = { rough: 0.3, metal: 0, map, relief, deep: 0.45, shine: 1.35 };
  return { body: mat('#FFFFFF', { ...o, tinted: true }), head: mat('#A9CDB2', o), pale: mat('#E4EBC4', o), dark: mat('#5F8069', o) };
}
// The ribbon's tartan: red, crossed with bottle green and navy, a fine yellow line.
function tartan() {
  return tiled(canvasTex(128, 128, (pen, w) => {
    pen.fillStyle = '#A81E22';
    pen.fillRect(0, 0, w, w);
    for (const turn of [0, 1]) for (const [at, wide, ink] of [[0.1, 0.24, 'rgba(12,52,36,0.72)'], [0.42, 0.12, 'rgba(18,26,64,0.72)'], [0.2, 0.03, '#E8C860'], [0.72, 0.035, '#F0E6D0'], [0.84, 0.03, 'rgba(12,30,30,0.8)']]) {
      pen.fillStyle = ink;
      if (turn) pen.fillRect(0, at * w, w, wide * w); else pen.fillRect(at * w, 0, wide * w, w);
    }
    for (let k = 0; k < 64; k += 1) { pen.fillStyle = 'rgba(255,255,255,' + 0.05 * (k % 2) + ')'; pen.fillRect(0, k * 2, w, 1); }
  }));
}
// A ball pressed into another shape by a rule for each of its points.
function pressed(cols, rows, rule) {
  const g = new THREE.SphereGeometry(1, cols, rows);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k += 1) p.setXYZ(k, ...rule(p.getX(k), p.getY(k), p.getZ(k)));
  g.computeVertexNormals();
  // The seam where the ball closes is smoothed by hand.
  const n = g.attributes.normal;
  for (let j = 0; j <= rows; j += 1) {
    const [a, b] = [j * (cols + 1), j * (cols + 1) + cols];
    const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export default {
  id: 'nessie',
  line: 'Two humps. Probably a toy. Probably',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const skin = hides();
    const beast = group(g);
    const under = shade(g, 0.12, 0.035, 0.5);

    // Its body: one long tube of hide, laid along its spine afresh each frame.
    const tube = new THREE.BufferGeometry();
    const count = (RINGS + 1) * (SIDES + 1);
    const [place, normal] = [0, 1].map(() => new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const [uv, tint, index] = [new Float32Array(count * 2), new Float32Array(count * 3), []];
    for (let i = 0; i <= RINGS; i += 1) for (let j = 0; j <= SIDES; j += 1) {
      const k = i * (SIDES + 1) + j;
      uv.set([(j / SIDES) * 2, (i / RINGS) * 6], k * 2);
      const belly = clamp(-Math.cos((j / SIDES) * TAU) * 1.4 + 0.1);
      tint.set([mix(0.42, 1.2, belly), mix(0.72, 1.26, belly), mix(0.58, 0.9, belly)], k * 3);
      if (i < RINGS && j < SIDES) index.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1);
    }
    tube.setAttribute('position', place);
    tube.setAttribute('normal', normal);
    tube.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    tube.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    tube.setIndex(index);
    tube.boundingSphere = new THREE.Sphere(V(0, 0, 0), 0.45);
    const body = put(beast, tube, skin.body);
    body.frustumCulled = false;

    // Its head, looking along +z: a long soft muzzle, heavy brows, two small knobs, whiskers.
    const head = group(beast);
    head.rotation.order = 'YXZ';
    head.scale.setScalar(HEAD);
    put(head, pressed(32, 22, (x, y, z) => {
      const f = clamp((z + 0.1) / 1.1);
      const wide = mix(0.0148, 0.0098, ease(clamp(f * 1.6))) + 0.0022 * bump((f - 0.55) / 0.6);
      return [x * wide, y * mix(0.0142, 0.0078, ease(clamp(f * 1.5))) - 0.0042 * ease(f) + (y < 0 ? 0.0022 * f : 0), z * 0.0255 + 0.0085];
    }), skin.head);
    const jaw = group(head, [0, -0.0062, 0.002]);
    put(jaw, pressed(24, 12, (x, y, z) => [x * mix(0.0112, 0.0084, clamp(z)), y * 0.0046 - 0.0008, z * 0.0145 + 0.014]), skin.pale);
    put(head, new THREE.SphereGeometry(1, 14, 8), mat('#5A2A2C', { rough: 0.35 }), [0, -0.0062, 0.0185], [0, 0, 0], [0.0078, 0.0026, 0.0115]);
    const cheeks = [-1, 1].map((s) => put(head, new THREE.SphereGeometry(0.0062, 16, 12), skin.head, [s * 0.0052, -0.0038, 0.0115]));
    const eyes = [];
    const pile = crew(head);
    for (const s of [-1, 1]) {
      const socket = group(head, [s * 0.0108, 0.0052, 0.0095], [0, s * 0.62, 0]);
      put(socket, new THREE.SphereGeometry(0.0046, 20, 14), mat('#17130C', { rough: 0.04, shine: 2.2 }));
      put(socket, lathe([[0.0019, 0.00425], [0.0027, 0.0039], [0.0034, 0.0033]], 28, 2).rotateX(Math.PI / 2), mat('#D89A34', { rough: 0.12, glow: '#6A4210', power: 0.7, side: THREE.DoubleSide }));
      put(socket, new THREE.SphereGeometry(0.0007, 10, 8), mat('#FFFFFF', { glow: '#FFFFFF', power: 0.9 }), [-0.0012 * s, 0.0016, 0.0043]);
      const lid = put(socket, new THREE.SphereGeometry(0.0051, 20, 8, 0, TAU, 0, Math.PI * 0.5), skin.dark);
      eyes.push(lid);
      pile.put(skin.head, lathe([[0, 0.0092], [0.0017, 0.0086], [0.0021, 0.0072], [0.0013, 0.0054], [0.0014, 0.002], [0.0024, 0]], 14, 2), [s * 0.006, 0.0118, -0.0035], [-0.25, 0, -s * 0.28]);
      pile.put(skin.dark, new THREE.SphereGeometry(0.0011, 12, 8), [s * 0.0038, -0.0006, 0.0327], [0, 0, 0]);
      const wire = mat('#E6DFC4', { rough: 0.4 });
      for (let k = 0; k < 4; k += 1) {
        const [a, l] = [0.35 - k * 0.3, 0.017 - k * 0.0016];
        pile.put(wire, bar([V(s * 0.0072, -0.0032 - k * 0.0007, 0.029 - k * 0.0016), V(s * (0.0072 + l * 0.55), -0.003 + a * 0.004, 0.0315 - k * 0.002), V(s * (0.0072 + l), -0.0075 + a * 0.006, 0.0305 - k * 0.003)], 0.00022, 10, 5));
      }
    }
    pile.done();

    // The ribbon, tied in a bow under its chin.
    const ribbon = group(beast);
    const plaid = mat('#FFFFFF', { rough: 0.6, map: tartan(), side: THREE.DoubleSide, shine: 1.1 });
    const cloth = (geometry) => { const [p, u] = [geometry.attributes.position, geometry.attributes.uv]; for (let k = 0; k < p.count; k += 1) u.setXY(k, p.getX(k) / 0.012, p.getY(k) / 0.012); return geometry; };
    const band = lathe([[0.0126, -0.0052], [0.0141, -0.0047], [0.0144, 0], [0.0138, 0.0047], [0.0122, 0.0052]], 40, 2);
    for (let k = 0; k < band.attributes.uv.count; k += 1) band.attributes.uv.setXY(k, band.attributes.uv.getX(k) * 7, band.attributes.uv.getY(k) * 0.9);
    const bow = crew(ribbon);
    bow.put(plaid, band);
    for (const s of [-1, 1]) {
      bow.put(plaid, cloth(pressed(20, 12, (x, y, z) => { const f = (x * s + 1) / 2; return [s * f * 0.0165, y * mix(0.0022, 0.0078, f ** 0.7), z * mix(0.0016, 0.0036, bump(f))]; })), [0, 0.0004, 0.0155], [0, -s * 0.35, s * 0.18]);
      bow.put(plaid, cloth(cut(new THREE.Shape([[-0.0022, 0], [0.0022, 0], [0.0042, -0.021], [0, -0.0175], [-0.0042, -0.0225]].map(([x, y]) => new THREE.Vector2(x, y))), 0.0007, 0.0002)), [s * 0.002, -0.001, 0.0148], [-0.06, 0, s * 0.36]);
    }
    bow.put(plaid, cloth(pressed(18, 12, (x, y, z) => [x * 0.0032, y * 0.0036, z * 0.0028])), [0, 0, 0.0168]);
    bow.done();

    // Rings on the water, and what flies and bubbles.
    const wave = canvasTex(256, 256, (pen, w) => {
      const r = w / 2;
      const c = pen.createRadialGradient(r, r, 0, r, r, r);
      for (const [t, a] of [[0, 0], [0.5, 0], [0.6, 0.22], [0.66, 0.05], [0.78, 0.12], [0.86, 0.85], [0.92, 0.25], [1, 0]]) c.addColorStop(t, 'rgba(255,255,255,' + a + ')');
      pen.fillStyle = c;
      pen.fillRect(0, 0, w, w);
    });
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const rings = Array.from({ length: 10 }, () => {
      const m = put(g, flat, new THREE.MeshBasicMaterial({ map: wave, color: '#BFE0DC', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [0, 0.0022, 0]);
      m.raycast = () => {};
      m.visible = false;
      m.scale.setScalar(0.01);
      return { m, age: 9, long: 1, size: 0.1, k: 0 };
    });
    let nextRing = 0;
    // On water that has waves of its own they are that water's (ctx.ring, main/lay.js), and these are left out.
    const ripple = (x, z, size = 0.16, k = 0.4, long = 1.8) => { if (at.ring) { at.ring(x, z, size, k); return; } const r = rings[nextRing++ % rings.length]; Object.assign(r, { age: 0, long, size, k }); r.m.position.set(x, 0.0022 + 0.0002 * (nextRing % 12), z); };
    const N = 190;
    const drops = motes(g, N, '#DDF2F0', { additive: false, soft: true });
    const wet = Array.from({ length: N }, () => ({ live: false, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, long: 1, size: 0.004 }));
    // Bubbles are little domes of glass that sit on the water.
    const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 3, 0, TAU, 0, Math.PI / 2), glass('#E4F6F2', { body: 0.12, edge: 0.9, shine: 1.8 }), 40);
    domes.frustumCulled = false;
    domes.raycast = () => {};
    g.add(domes);
    const [spot, none] = [new THREE.Matrix4(), new THREE.Matrix4().makeScale(0, 0, 0)];
    for (let k = 0; k < domes.count; k += 1) domes.setMatrixAt(k, none);
    let nextDrop = 0;
    const drop = (o) => Object.assign(wet[nextDrop++ % N], { live: true, kind: 0, vx: 0, vy: 0, vz: 0, age: 0, long: 3, size: 0.004 }, o);
    const splash = (x, z, n, power) => { for (let k = 0; k < n; k += 1) { const a = hash(nextDrop * 1.7) * TAU; const s = power * (0.3 + 0.7 * hash(nextDrop * 3.1)); drop({ x: x + Math.cos(a) * 0.02, y: 0.004, z: z + Math.sin(a) * 0.02, vx: Math.cos(a) * s * 0.4, vz: Math.sin(a) * s * 0.4, vy: s, size: 0.0025 + 0.003 * hash(nextDrop) }); } };

    // How it lies now, where it is, and where it looks.
    const spine = LIES.rest.map(([x, y]) => [x, y]);
    const at = { x: 0, z: 0, turn: 0, swim: 0, look: 0, side: 0, puff: 0, jaw: 0, shut: 0, count: 0, soon: 1.5, nextBlink: 3, dt: 0, ring: null };
    const eye = V(0.3, 0.5, 1.2);
    const [nod, yaw] = [spring(0, 9, 0.7), spring(Math.PI / 2, 7, 0.75)];
    // From how it lies to another way, its head leading (lag > 0) or its tail (lag < 0).
    const lie = (name, seconds, lag = 0.8, wait = 0, curve = ease) => {
      let from = null;
      play.go(seconds, (p) => {
        from ??= spine.map(([x, y]) => [x, y]);
        const last = spine.length - 1;
        spine.forEach((s, i) => {
          const late = Math.abs(lag) * (lag > 0 ? 1 - i / last : i / last);
          const q = curve(clamp(p * (1 + Math.abs(lag)) - late));
          s[0] = mix(from[i][0], LIES[name][i][0], q);
          s[1] = mix(from[i][1], LIES[name][i][1], q);
        });
      }, wait);
    };
    const inBeast = (x) => [at.x + Math.cos(at.turn) * x, at.z - Math.sin(at.turn) * x];
    const swimTo = (x, z, turn, seconds, wait) => {
      let from = null;
      play.go(seconds, (p) => {
        from ??= { ...at, by: Math.atan2(Math.sin(turn - at.turn), Math.cos(turn - at.turn)) };
        at.x = mix(from.x, x, ease(p));
        at.z = mix(from.z, z, ease(p));
        at.turn = from.turn + from.by * ease(p);
        at.swim = bump(p);
      }, wait);
    };
    const gulp = (wait) => {
      sounds.tone(210, { at: wait, to: 62, len: 0.24, level: 0.13 });
      sounds.tone(90, { at: wait + 0.2, to: 230, len: 0.1, level: 0.08 });
      sounds.air(500, { at: wait, to: 160, len: 0.35, level: 0.07, kind: 'lowpass' });
    };
    const blub = (wait, f = 340) => sounds.tone(f, { at: wait, to: f * 2.1, len: 0.07, level: 0.035 });
    const dive = () => {
      gulp(0.3);
      play.at(0.28, () => { const [x, z] = inBeast(0.06); ripple(x, z, 0.2, 0.55, 2); splash(x, z, 9, 0.7); });
      play.at(0.55, () => { const [x, z] = inBeast(-0.06); ripple(x, z, 0.24, 0.6, 2.2); splash(x, z, 9, 0.8); });
      play.at(0.8, () => ripple(at.x, at.z, 0.34, 0.35, 2.6));
      lie('under', 0.95, 0.8, 0.08);
    };
    const rise = (wait) => {
      lie('rest', 1.1, 0.5, wait);
      play.at(wait + 0.4, () => { for (const x of [0.06, -0.06]) { const [a, b] = inBeast(x); ripple(a, b, 0.19, 0.45, 2.2); } });
      sounds.air(420, { at: wait + 0.35, to: 900, len: 0.4, level: 0.045, kind: 'lowpass' });
      blub(wait + 0.8, 260);
      blub(wait + 0.95, 330);
    };
    const pose = [];
    const [T, S, B, P, Q] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    const basis = new THREE.Matrix4();
    const mouth = V(0, 0, 0);
    // A smooth line through the spine's places.
    const along = (u, list) => {
      const f = clamp(u) * (list.length - 1);
      const i = Math.min(list.length - 2, Math.floor(f));
      const t = f - i;
      const [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
      const one = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      return one;
    };
    // More rings where it bends most, over the humps.
    const even = (f) => (f < 0.12 ? mix(0, 0.17, f / 0.12) : f < 0.76 ? mix(0.17, 0.66, (f - 0.12) / 0.64) : mix(0.66, 1, (f - 0.76) / 0.24));
    const rung = (f) => { const u = even(f); return u > 0.2 && u < 0.6 ? u - 0.021 * Math.sin((u - 0.3) * 10 * Math.PI) : u; };
    const lay = (t) => {
      spine.forEach(([x, y], i) => {
        const f = i / (spine.length - 1);
        const bob = Math.sin(t * 1.5 - i * 0.7) * 0.0016;
        pose[i] = [x, y + bob, Math.sin(t * 11 + i * 0.85) * 0.022 * at.swim * (1.2 - f) + Math.sin(t * 0.8 + i * 0.5) * 0.002, THICK[i]];
      });
      for (let i = 0; i <= RINGS; i += 1) {
        const u = rung(i / RINGS);
        const [now, next, prev] = [along(u, pose), along(u + 0.004, pose), along(u - 0.004, pose)];
        P.set(now(0), now(1), now(2));
        T.set(next(0) - prev(0), next(1) - prev(1), next(2) - prev(2)).normalize();
        S.set(0, 0, 1).addScaledVector(T, -T.z).normalize();
        B.crossVectors(S, T);
        const r = Math.max(0.0006, now(3));
        for (let j = 0; j <= SIDES; j += 1) {
          const a = (j / SIDES) * TAU;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const k = i * (SIDES + 1) + j;
          place.setXYZ(k, P.x + (B.x * c + S.x * s) * r, P.y + (B.y * c + S.y * s) * r, P.z + (B.z * c + S.z * s) * r);
          normal.setXYZ(k, B.x * c + S.x * s, B.y * c + S.y * s, B.z * c + S.z * s);
        }
        if (i === Math.round(RINGS * 0.945)) { Q.copy(B).negate(); ribbon.matrixAutoUpdate = false; basis.makeBasis(S.clone().negate(), T, Q).setPosition(P); ribbon.matrix.copy(basis).scale(S.setScalar(1.27)); ribbon.matrixWorldNeedsUpdate = true; }
      }
      head.position.copy(P);
      head.position.y += 0.004;
      place.needsUpdate = normal.needsUpdate = true;
    };
    lay(0);

    return {
      group: g,
      line: () => ['Two humps. Probably a toy. Probably', 'It was over there a moment ago', 'It has manners. It also has water'][at.count % 3],
      click(part, ctx) {
        if (play.busy) return;
        if (ctx?.eye) eye.copy(ctx.eye);
        const within = ctx?.keep ?? ((x, z) => [x, z]);   // clear of what stands in the water
        const n = at.count % 3;
        const round = Math.floor(at.count / 3);
        at.count += 1;
        if (n === 0) {
          // Up with its neck, and seen. Then under with a gulp, two breaths of nothing at all, and up again a way off, looking innocent.
          const s = round % 2 ? 1 : -1;
          lie('up', 0.95, 0.25);
          swimTo(at.x, at.z, Math.atan2(at.z - eye.z, eye.x - at.x) + 0.75, 1.1, 0.1);
          play.at(0.25, () => { const [a, b] = inBeast(0.12); ripple(a, b, 0.2, 0.6, 2.2); splash(a, b, 12, 0.8); });
          sounds.air(420, { at: 0.15, to: 1500, len: 0.5, level: 0.05, kind: 'lowpass' });
          play.go(0.5, (p) => { at.look = ease(p); }, 0.6);
          for (const w of [1.6, 2.05, 3.5]) play.go(0.26, (p) => { at.shut = bump(p); }, w);
          sounds.tone(392, { at: 1.55, to: 523, len: 0.22, level: 0.02, wave: 'sawtooth', band: 1300, attack: 0.03 });
          play.go(0.5, (p) => { at.look = 1 - ease(p); }, 4.4);
          play.at(4.3, () => {
            dive();
            swimTo(...within(s * 0.4, -0.22), s < 0 ? 0.35 : -0.35, 2.2, 0.95);
            rise(3.3);
          });
        }
        if (n === 1) {
          dive();
          const [dx, dz] = [eye.x - at.x, eye.z - at.z];
          const far = Math.hypot(dx, dz) || 1;
          const go = Math.min(0.4, Math.max(0.05, far - 0.66));
          const [x, z] = within(at.x + (dx / far) * go, at.z + (dz / far) * go);
          const facing = Math.atan2(-dz, dx);
          swimTo(x, z, facing + 0.75, 2.4, 1);
          for (let k = 0; k < 16; k += 1) {
            const f = k / 15;
            play.at(1.1 + f * 2.1, () => {
              const q = ease(clamp(f * 0.95 + 0.05));
              const off = (hash(k * 3 + round) - 0.5) * 0.03;
              const [bx, bz] = [mix(at.x, x, 0.1) + off * 0.6, mix(at.z, z, 0.1) + off];
              for (let b = 0; b < 3; b += 1) drop({ kind: 1, x: bx + (hash(k * 5 + b) - 0.5) * 0.03, z: bz + (hash(k * 7 + b) - 0.5) * 0.03, y: 0.002, long: 1.3 + 1.3 * hash(k + b) + 0.4 * q, size: 0.007 + 0.011 * hash(k * 9 + b) });
              if (k % 3 === 0) ripple(bx, bz, 0.06, 0.3, 1.1);
            });
            blub(1.1 + f * 2.1, 260 + 240 * hash(k * 13));
          }
          lie('up', 1.9, 0.35, 3.5);
          play.at(3.85, () => { const [a, b] = inBeast(0.12); ripple(a, b, 0.17, 0.6, 2.2); splash(a, b, 12, 0.8); });
          play.at(4.3, () => { const [a, b] = inBeast(0.12); ripple(a, b, 0.24, 0.45, 2.6); });
          sounds.air(380, { at: 3.7, to: 1300, len: 0.8, level: 0.06, kind: 'lowpass' });
          play.go(0.9, (p) => { at.look = ease(p); }, 4.5);
          // Two slow blinks, and a word in the accent of the country: a very small set of pipes.
          for (const w of [5.7, 6.15]) play.go(0.3, (p) => { at.shut = bump(p); }, w);
          for (const [f, w, l] of [[233, 5.6, 0.95], [349, 5.65, 0.3], [466, 5.95, 0.6]]) sounds.tone(f, { at: w, len: l, level: 0.022, wave: 'sawtooth', band: 1300, attack: 0.06, vib: [6, 3] });
          play.go(0.8, (p) => { nod.to = 0.22 * bump(p); }, 5.8);
        }
        if (n === 2) {
          // A breath, a neat arc of water past the owner's shoulder, and down with great dignity.
          lie('breath', 0.9, 0.2);
          play.go(0.9, (p) => { at.puff = ease(p); at.side = ease(p); nod.to = -0.35 * ease(p); });
          sounds.air(700, { to: 2200, len: 0.8, level: 0.05, attack: 0.5 });
          const long = round % 2 ? 1.5 : 1.15;
          let sent = 0;
          play.go(long, (p) => {
            at.puff = 1 - ease(p);
            at.jaw = clamp(bump(p) * 3);
            const want = Math.floor(p * long * 210);
            const a = head.rotation.y + at.turn;
            for (; sent < want; sent += 1) {
              const v = 1.5 * (1 - 0.25 * p) + 0.008 * hash(sent);
              drop({ kind: 2, x: mouth.x, y: mouth.y, z: mouth.z, vx: Math.sin(a) * v * 0.62, vz: Math.cos(a) * v * 0.62, vy: v * 0.98, size: 0.0098 - 0.003 * hash(sent * 3), age: 0 });
              // Each sets out a hair after the last, so the arc has no gaps.
              const d = wet[(nextDrop - 1) % N];
              const early = (p * long * 210 - sent) / 210 - at.dt;
              d.x += d.vx * early; d.z += d.vz * early; d.y += d.vy * early - 4.9 * early * early; d.vy -= 9.8 * early;
            }
          }, 1.05);
          sounds.air(2600, { at: 1.05, to: 1900, len: long, level: 0.05, attack: 0.05 });
          for (let k = 0; k < 9; k += 1) blub(1.5 + k * 0.13, 600 + 500 * hash(k * 3));
          const then = 1.05 + long;
          play.go(0.7, (p) => { at.side = 1 - ease(p); nod.to = -0.35 * (1 - ease(p)); }, then + 0.15);
          play.go(0.7, (p) => { at.shut = ease(clamp(p * 1.6)) * 0.62; }, then + 0.7);
          lie('tail', 2.6, 0.75, then + 0.9);
          play.go(0.8, (p) => { at.look = 1 - ease(p); }, then + 1.6);
          play.at(then + 1.9, () => { const [a, b] = inBeast(0.12); ripple(a, b, 0.2, 0.5, 2.4); });
          // The tail stands a moment, gives one small wave, and follows.
          lie('under', 1.5, -0.2, then + 3.9);
          gulp(then + 4.5);
          play.at(then + 4.75, () => { const [a, b] = inBeast(-0.13); ripple(a, b, 0.13, 0.65, 2.2); splash(a, b, 5, 0.5); at.shut = 0; });
          swimTo(0, 0, 0, 2.4, then + 5.4);
          rise(then + 7.6);
        }
      },
      frame(t, dt, ctx) {
        dt = Math.min(dt, 0.1);
        at.dt = dt;
        at.ring = ctx?.ring ?? null;
        play.tick(t);
        if (ctx?.eye) eye.lerp(ctx.eye, 1 - Math.exp(-dt * 5));
        beast.position.set(at.x, 0, at.z);
        beast.rotation.y = at.turn;
        lay(t * (ctx?.phase === 'launch' ? 2 : 1));
        const low = clamp((spine[5][1] + 0.05) / 0.06);
        under.position.x = at.x;
        under.position.z = at.z;
        under.rotation.y = at.turn;
        under.material.opacity = 0.5 * low;
        // Its head turns to the owner, or for the squirt a quarter away from them.
        const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
        const [wx, wz] = [eye.x - at.x, eye.z - at.z];
        const [ex, ez] = [wx * c - wz * s - head.position.x, wx * s + wz * c - head.position.z];
        const want = clamp(Math.atan2(ex, ez) + 1.15 * at.side, 0.1, 2.9);
        yaw.to = mix(Math.PI / 2, want, at.look);
        const pitch = -Math.atan2(eye.y - head.position.y, Math.hypot(ex, ez)) * 0.7 * (1 - at.side);
        head.rotation.set(clamp(pitch, -0.7, 0.4) * at.look + nod.tick(dt), yaw.tick(dt), Math.sin(t * 0.9) * 0.05 * at.look);
        mouth.set(0, -0.006, 0.031).multiplyScalar(HEAD).applyEuler(head.rotation).add(head.position).applyAxisAngle(V(0, 1, 0), at.turn);
        mouth.x += at.x;
        mouth.z += at.z;
        if (t > at.nextBlink + 0.24) at.nextBlink = t + 2 + 3 * hash(Math.floor(t));
        const shut = Math.max(at.shut, bump((t - at.nextBlink) / 0.22));
        for (const lid of eyes) lid.rotation.x = mix(-0.75, 0.85, shut);
        for (const cheek of cheeks) cheek.scale.setScalar(0.8 + 0.65 * at.puff);
        jaw.rotation.x = 0.05 + 0.16 * at.jaw;
        // Even at rest it breathes, and the water knows.
        at.soon -= dt;
        if (at.soon < 0 && low > 0.9) { at.soon = 2.6 + 2 * hash(Math.floor(t * 3)); const [x, z] = inBeast(hash(Math.floor(t)) > 0.5 ? 0.06 : -0.062); ripple(x, z, 0.12, 0.2, 2.8); }
        for (const r of rings) {
          r.age += dt / r.long;
          r.m.visible = r.age < 1;
          if (r.m.visible) { r.m.scale.setScalar(r.size * mix(0.25, 1, 1 - (1 - r.age) ** 2)); r.m.material.opacity = r.k * (1 - r.age) ** 1.5 * clamp(r.age * 8); }
        }
        let dome = 0;
        wet.forEach((d, k) => {
          if (d.live) {
            d.age += dt;
            if (d.kind === 1) { if (d.age > d.long) d.live = false; } else {
              d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= 9.8 * dt;
              if (d.y < 0) { d.live = false; if (d.kind === 2 && k % 19 === 0) ripple(d.x, d.z, 0.07, 0.4, 1.2); }
            }
          }
          if (d.live && d.kind === 1 && dome < domes.count) { const w = d.size * clamp(d.age * 7); domes.setMatrixAt(dome, spot.makeScale(w, w, w).setPosition(d.x, 0.001, d.z)); dome += 1; }
          drops.set(k, d.x, d.y + 0.001, d.z, d.size, d.live && d.kind !== 1 ? 0.8 : 0);
        });
        for (; dome < domes.count; dome += 1) domes.setMatrixAt(dome, none);
        domes.instanceMatrix.needsUpdate = true;
        drops.done();
      },
    };
  },
};
