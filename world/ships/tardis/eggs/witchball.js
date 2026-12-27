// A crystal globe on three iron claws, smoke turning in it, and in the smoke three very small hags who
// were shut in there long ago. Clicked, the smoke whirls and they crowd to the glass, palms flat on it,
// and cackle; clicked again they chant, the globe rocks on its claws and a crack of violet light runs
// down it, and heals; the third click names them, which is the one thing they cannot bear: they turn
// their backs and sulk, three noses in profile. Between midnight and one they dance.
import { THREE, canvasTex, LOW, worn, glass, put, group, shade, halo, clockwork, spring, sounds, hash, mix, ease, bump, clamp, crew, weld, TAU, lit } from './craft.js';

const R = 0.045;                                    // the globe
const UP = 0.0605;                                  // its middle over the shelf
const BED = -0.0285;                                // where the hags stand, from the globe's middle

// A round rod bent through points, as thick at each as its radius says, its end drawn to a tip.
function rod(points, radii, sides = 8, rows = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  curve.arcLengthDivisions = 36;
  const g = new THREE.TubeGeometry(curve, rows, 1, sides, false);
  const { position } = g.attributes;
  const [p, c] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let j = 0; j <= rows; j += 1) {
    const u = j / rows;
    const at = u * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(at));
    const r = mix(radii[k], radii[k + 1], ease(at - k));
    curve.getPointAt(u, c);
    for (let i = 0; i <= sides; i += 1) {
      const n = j * (sides + 1) + i;
      p.fromBufferAttribute(position, n).sub(c).multiplyScalar(r).add(c);
      position.setXYZ(n, p.x, p.y, p.z);
    }
  }
  return g;
}
// A place on the globe, from its middle: round it, up it, and how far off the glass.
const on = (a, up, off = 0) => [Math.sin(a) * Math.cos(up) * (R + off), Math.sin(up) * (R + off), Math.cos(a) * Math.cos(up) * (R + off)];

///////////////
// Smoke and shadow
///////////////

// The smoke: a lit bank of it at the back of the globe, and thin wisps of the same before the hags.
function smoke(front) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uTurn: { value: 0 }, uStir: { value: 0 }, uGlow: { value: 0 }, uThin: { value: 1 } },
    vertexShader: 'varying vec3 at; varying vec3 n; varying vec3 v; void main() { at = position / 0.043; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `
      uniform float uT, uTurn, uStir, uGlow, uThin;
      varying vec3 at, n, v;
      float dot3(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 4375.85); }
      float puff(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(dot3(i), dot3(i + vec3(1, 0, 0)), f.x), mix(dot3(i + vec3(0, 1, 0)), dot3(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(dot3(i + vec3(0, 0, 1)), dot3(i + vec3(1, 0, 1)), f.x), mix(dot3(i + vec3(0, 1, 1)), dot3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        float a = uTurn + sin(at.y * 3.0 + uT * 0.3) * (0.5 + uStir);
        vec3 p = vec3(cos(a) * at.x + sin(a) * at.z, at.y, cos(a) * at.z - sin(a) * at.x);
        vec3 q = p * vec3(2.4, 3.6, 2.4) + vec3(0.0, -uT * 0.16, 0.0);
        float w = puff(q);
        float k = 0.55 * puff(q + w * 1.6) + 0.3 * puff(q * 2.1 + w * 2.0) + 0.15 * puff(q * 4.3);
        float seen = abs(dot(normalize(n), normalize(v)));
        vec2 screen = normalize(n).xy;
        float s = smoothstep(0.22, 0.8, k);
        // Peach light folds into the blue vapour at the foot of the image.
        vec2 curl = screen - vec2(0.17, -0.5 + 0.14 * sin(4.0 * screen.x + 2.5 * w));
        curl += (k - 0.5) * vec2(0.3, 0.45);
        float fire = exp(-dot(curl, curl * vec2(4.8, 10.0))) * seen;
        vec3 blue = mix(vec3(0.035, 0.015, 0.11), vec3(0.32, 0.21, 0.94), s);
        blue += uGlow * vec3(0.27, 0.08, 0.56) * (0.3 + s);
        vec3 light = mix(vec3(0.28, 0.62, 1.6), vec3(1.75, 0.9, 0.52), smoothstep(-0.3, 0.55, screen.x + k - 0.55));
        ${front ? `
        float wisps = smoothstep(0.23, 0.8, k) * uThin * 0.46;
        gl_FragColor = vec4(blue + light * fire, (wisps + fire * 0.94) * smoothstep(0.0, 0.5, seen));` : `
        vec3 ink = blue * (0.18 + 0.65 * seen) + light * fire * 1.65;
        gl_FragColor = vec4(ink, 1.0);`}
        #include <colorspace_fragment>
      }`,
    transparent: front, depthWrite: !front, side: front ? THREE.FrontSide : THREE.BackSide, toneMapped: false,
  });
}
// Cold light through the sleeves, nearly white where the fingers press against the crystal.
const shadow = (shell = null) => new THREE.ShaderMaterial({
  uniforms: { uPalm: { value: 0 }, uShell: { value: shell } },
  vertexShader: `
    uniform float uPalm;
    uniform vec4 uShell;
    varying float pale;
    varying vec3 n, v;
    void main() {
      vec3 q = position;
      pale = 0.0;
      ${shell ? `
      pale = smoothstep(0.008, 0.012, -q.y) * (0.48 + 0.52 * uPalm);
      if (q.y < -0.0098) {
        // Turn the open palm outwards as the wrist bends.
        float twist = 0.83 * uPalm;
        q.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * q.xz;
        float b = uPalm * 2.02;
        float y = q.y + 0.0098;
        q.y = -0.0098 + y * cos(b) + q.z * sin(b);
        q.z = q.z * cos(b) - y * sin(b);
      }` : ''}
      vec4 p = modelViewMatrix * vec4(q, 1.0);
      ${shell ? `
      // Fingertips slide along the inside of the crystal, even between poses.
      vec3 offset = p.xyz - uShell.xyz;
      p.xyz = uShell.xyz + offset * min(1.0, uShell.w / max(0.00001, length(offset)));` : ''}
      n = normalMatrix * normal;
      v = -p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying float pale;
    varying vec3 n, v;
    void main() {
      vec3 m = normalize(n);
      float rim = 1.0 - abs(dot(m, normalize(v)));
      float key = max(dot(m, vec3(-0.57, -0.49, 0.65)), 0.0);
      vec3 cloth = vec3(0.033, 0.012, 0.075) + vec3(0.15, 0.15, 0.5) * (rim * rim + 0.46 * key);
      gl_FragColor = vec4(cloth + pale * vec3(0.66, 0.91, 1.25) * (0.8 + 0.2 * key), 1.0);
      #include <colorspace_fragment>
    }`,
  side: THREE.DoubleSide, toneMapped: false,
});

// Blue light from below catches the ridges round the eyes and the bared teeth.
function grimace(pen, w, h) {
  const light = pen.createRadialGradient(126, 184, 20, 128, 128, 132);
  light.addColorStop(0, '#E0FCFF'); light.addColorStop(0.63, '#9BDFFF'); light.addColorStop(1, '#454B9A');
  pen.fillStyle = light; pen.fillRect(0, 0, w, h);
  const arc = (ink, width, x, y, cx, cy, endX, endY) => {
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(cx, cy, endX, endY);
    pen.strokeStyle = ink; pen.lineWidth = width; pen.stroke();
  };
  for (const side of [-1, 1]) {
    pen.save(); pen.translate(128, 0); pen.scale(side, 1);
    arc('#37458A', 22, 15, 104, 47, 103, 88, 86);
    arc('#CEF9FF', 12, 6, 95, 54, 71, 88, 79);
    arc('#628BC1', 5, 24, 110, 58, 138, 95, 102);
    arc('#E3FDFF', 7, 30, 120, 56, 145, 91, 119);
    arc('#42568B', 7, 23, 132, 58, 144, 68, 188);
    arc('#27335F', 10, 7, 133, 14, 125, 24, 131);
    pen.restore();
  }
  arc('#4A558A', 23, 75, 184, 127, 123, 181, 184);
  arc('#2A2456', 20, 78, 184, 127, 200, 178, 184);
  pen.fillStyle = '#F6FCFF';
  for (let j = -4; j <= 4; j += 1) {
    const y = 151 + j * j * 1.12;
    pen.fillRect(124 + j * 10, y, 8, 14 + 4 * hash(j));
    pen.fillRect(124 + j * 10, 180 - 0.4 * j * j, 8, 8);
  }
  arc('#668EC4', 6, 85, 201, 126, 209, 171, 201);
}

// What all three are cut from: a ragged robe bent at the shoulders, a hooded head all nose and chin, a
// thin arm in a hanging sleeve with its fingers spread.
function patterns() {
  const profile = [[0.0074, 0], [0.0067, 0.0022], [0.0055, 0.007], [0.0047, 0.012], [0.005, 0.0165], [0.0054, 0.0195], [0.0044, 0.0225], [0.0024, 0.0242], [0, 0.0247]];
  const robe = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(12), 16);
  const p = robe.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const low = clamp(1 - y / 0.014);
    const fold = 1 + 0.09 * Math.sin(a * 7) * low;
    const bend = clamp((y - 0.009) / 0.015) ** 2 * 0.0052;
    p.setXYZ(i, x * fold, y + low ** 3 * 0.0011 * Math.sin(a * 5 + 1) - (y > 0.02 ? 0.0006 : 0), z * fold * 0.86 + bend);
  }
  robe.computeVertexNormals();
  const skull = new THREE.SphereGeometry(0.0038, 20, 16).scale(1, 1.22, 0.85).translate(0, 0, 0.001);
  const face = skull.attributes.position;
  for (let i = 0; i < face.count; i += 1) {
    const [x, y, z] = [face.getX(i), face.getY(i), face.getZ(i)];
    skull.attributes.uv.setXY(i, 0.5 + x / 0.0076, 0.5 + y / 0.0093);
    // Taper the jaw and push out the brow, the cheekbones and hooked bridge of the nose.
    const ridge = Math.exp(-((x / 0.00068) ** 2) - ((y - 0.0004) / 0.0012) ** 2);
    const brow = Math.exp(-(((y - 0.0012 - 0.24 * Math.abs(x)) / 0.00042) ** 2));
    const cheek = Math.exp(-(((Math.abs(x) - 0.0024) / 0.0012) ** 2) - ((y + 0.0005) / 0.0009) ** 2);
    face.setXYZ(i, x * (1 - 0.16 * clamp(-y / 0.004)), y, z + (z > 0.001 ? 0.0022 * ridge + 0.0005 * brow + 0.0007 * cheek : 0));
  }
  skull.computeVertexNormals();
  const hood = rod([[0, -0.003, -0.0015], [0, 0.0008, -0.0012], [0, 0.0036, -0.002], [0, 0.0054, -0.0036], [0, 0.0065, -0.0047]], [0.004, 0.0047, 0.0038, 0.0018, 0.0002], 12, 8);
  const locks = [-1, 1].flatMap((k) => [0, 1, 2].map((j) => rod([[k * 0.0033, 0.0023, 0.0014 - j * 0.0012], [k * (0.004 + j * 0.0006), -0.0024, 0.0014], [k * 0.004, -0.0065 - j * 0.002, 0.0022 - j * 0.001]], [0.00085, 0.0007, 0.0001], 5, 5)));
  const head = weld([hood, ...locks]);
  const eyes = weld([-1, 1].map((k) => new THREE.SphereGeometry(0.00067, 8, 5).scale(1, 0.48, 0.6).rotateZ(k * 0.23).translate(k * 0.00155, 0.001, 0.00385)));
  const sleeve = rod([[0, 0.0008, 0], [0, -0.003, 0], [0, -0.0084, -0.0004]], [0.0022, 0.0024, 0.0038], 8, 5);
  const wrist = rod([[0, -0.003, 0], [0, -0.0085, 0], [0, -0.0098, 0], [0, -0.012, 0]], [0.0011, 0.0009, 0.0011, 0.0016], 6, 6);
  const palm = new THREE.SphereGeometry(0.003, 10, 8).scale(0.96, 1.13, 0.38).translate(0, -0.0126, 0);
  const fingers = [-1.15, -0.42, -0.05, 0.29, 0.72].map((a, k) => {
    const length = k ? 0.0086 - 0.002 * Math.abs(a) : 0.0057;
    const x = Math.sin(a) * length;
    const y = -Math.cos(a) * length;
    return rod([[(k - 2) * 0.001, -0.013, 0], [x * 0.74, -0.013 + y * 0.62, 0.0002],
      [x, -0.013 + y, -0.0002]], [0.00076, 0.0005, 0.00017], 5, 4);
  });
  return { robe, head, skull, eyes, arm: weld([sleeve, wrist, palm, ...fingers]) };
}

///////////////
// The find
///////////////

export default {
  id: 'witchball',
  line: 'A crystal globe. Something in it giggled',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, 0.05, 0.05, 0.75);
    const body = group(g);

    // The stand: a ring of three twisted strands, and three birds' feet that hold the globe up.
    const iron = worn('#4A4550', 0.3, 0.88, 1.8);
    const horn = worn('#C2BAAA', 0.2, 0.85, 1.4);
    const pile = crew(body);
    for (let s = 0; s < 3; s += 1) {
      const strand = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, k) => { const [a, b] = [(k / 36) * TAU, (k / 36) * TAU * 7 + (s / 3) * TAU]; const r = 0.0215 + 0.0012 * Math.cos(b); return new THREE.Vector3(Math.sin(a) * r, 0.0152 + 0.0012 * Math.sin(b), Math.cos(a) * r); }), true);
      strand.arcLengthDivisions = 98;
      pile.put(iron, new THREE.TubeGeometry(strand, 49, 0.0013, 5, true));
    }
    for (let k = 0; k < 3; k += 1) {
      const turn = [0, (k / 3) * TAU + TAU / 6, 0];
      // The leg goes out from the ring and down to a toe curled up off the shelf.
      pile.put(iron, rod([[0, 0.0152, 0.02], [0, 0.0178, 0.031], [0, 0.0145, 0.041], [0, 0.0052, 0.0465], [0, 0.0033, 0.0535], [0, 0.0062, 0.0575]], [0.0028, 0.0042, 0.0036, 0.0028, 0.0031, 0.0021], 8, 14), [0, 0, 0], turn);
      pile.put(iron, new THREE.SphereGeometry(0.0032, 10, 7), [Math.sin(turn[1]) * 0.0575, 0.0062, Math.cos(turn[1]) * 0.0575], turn, [0.75, 0.75, 0.75]);
      // Three fingers up round the glass, knuckled, each ending in a talon.
      for (const f of [-1, 0, 1]) {
        const reach = f ? -0.36 : -0.14;
        const path = [-1.0, -0.82, -0.65, -0.5, -0.36].map((u, j) => { const [x, y, z] = on(f * (0.05 + 0.085 * j), u + (f ? 0 : (0.12 * j) / 4), 0.003 - 0.0002 * j); return [x, y + UP, z]; });
        pile.put(iron, rod([[0, 0.0165, 0.033], ...path.slice(1)], [0.0034, 0.0021, 0.0029, 0.0019, 0.0024], 7, 12), [0, 0, 0], turn);
        const tip = [0, 1, 2].map((j) => { const [x, y, z] = on(f * (0.39 + 0.03 * j), reach + 0.1 * j - (f ? 0 : 0.1), [0.0028, 0.0031, 0.0005][j]); return [x, y + UP, z]; });
        pile.put(horn, rod(tip, [0.0021, 0.0014, 0.00015], 7, 6), [0, 0, 0], turn);
      }
    }
    pile.done();

    // The globe and what is in it.
    const globe = group(body, [0, UP, 0]);
    const [bank, veil] = [smoke(false), smoke(true)];
    put(globe, new THREE.SphereGeometry(0.0436, 32, 16), bank);
    const mist = put(globe, new THREE.SphereGeometry(0.0432, 28, 14), veil);
    mist.renderOrder = 2;
    const ball = put(globe, new THREE.SphereGeometry(R, 44, 24), glass('#BCB6FF', { body: 0.012, edge: 0.46, shine: 1.1 }));
    if (LOW) ball.material.opacity = 0.14;
    ball.renderOrder = 4;
    const ember = halo(globe, '#FFCCBC', 0.062, [0.006, BED + 0.008, 0], 0.4);
    ember.renderOrder = 1;

    const cut = patterns();
    const dark = shadow();
    const skin = lit('#FFFFFF', 1, { map: canvasTex(256, 256, grimace) });
    const eyed = lit('#E7FCFF');
    const vapour = group(globe);
    const coven = group(vapour, [0, BED, 0]);
    // Match the radius in view space when the globe is picked up or put down.
    const shell = new THREE.Vector4();
    const centre = new THREE.Vector3();
    const locate = (renderer, scene, camera) => {
      centre.setFromMatrixPosition(globe.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const e = globe.matrixWorld.elements;
      shell.set(centre.x, centre.y, centre.z, (R - 0.001) * Math.hypot(e[0], e[1], e[2]));
    };
    const hags = [[1.14, 1.16], [1.24, 0.98], [1.04, 1.28]].map(([wide, tall], k) => {
      const h = group(coven);
      h.scale.set(wide, tall, wide);
      const robe = put(h, cut.robe, dark);
      const head = group(h, [0, 0.0246, 0.0062]);
      put(head, cut.head, dark);
      put(head, cut.skull, skin);
      const sleeved = shadow(shell);
      const eyes = put(head, cut.eyes, eyed);
      const arms = [-1, 1].map((s) => {
        const a = group(h, [s * 0.0046, 0.0195, 0.0034]);
        put(a, cut.arm, sleeved, [0, 0, 0], [0, 0, 0], [s, 1, 1]).onBeforeRender = locate;
        return a;
      });
      const a = (k / 3) * TAU;
      return { h, head, eyes, arms, sleeved, robe, reach: 0, x: Math.sin(a) * 0.0172, z: Math.cos(a) * 0.0172, face: a + Math.PI * 0.62, look: 0, nod: 0, lift: 0.5, spread: 0.2, y: 0 };
    });

    // The crack: a jagged line down the glass with a few short ones off it, and its light.
    const rift = group(globe);
    const jag = (from, to, n, wide, seed) => rod(Array.from({ length: n + 1 }, (_, k) => { const u = k / n; const off = k && k < n ? (hash(seed + k * 3.7) - 0.5) * 0.22 : 0; return on(mix(from[0], to[0], u) + off, mix(from[1], to[1], u) + off * 0.3, 0.0002); }), [wide * 0.25, wide * 0.65, wide * 0.45, 0.00004], 5, n * 4);
    const cracks = [jag([0.1, 1.05], [-0.12, -0.35], 9, 0.0009, 2), jag([0.04, 0.55], [0.52, 0.2], 5, 0.0006, 7), jag([-0.02, 0.3], [-0.5, 0.5], 5, 0.0006, 13), jag([0, 0.05], [0.32, -0.3], 4, 0.0005, 19)];
    const violet = lit('#B98AFF', 1.25);
    const lines = cracks.map((c) => { const m = put(rift, c, violet); m.renderOrder = 5; m.visible = false; m.raycast = () => {}; return m; });
    const glows = [[0.05, 0.8], [0.02, 0.4], [0, 0]].map(([a, u]) => { const s = halo(rift, '#8A3CFF', 0.05, on(a, u, 0.003), 0); s.renderOrder = 5; return s; });
    const pool = put(g, new THREE.PlaneGeometry(0.3, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ember.material.map, color: '#8A4CFF', blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [0, 0.0018, 0]);
    pool.raycast = () => {};

    const state = { count: 0, mode: 'rest', left: 0, stir: 0, turn: 0, glow: 0, want: 0, crack: 0, heal: 0, rock: 0, yaw: 0, knock: -1, hour: 12 };
    const tip = spring(0, 17, 0.14);
    const cackle = (at, f, n) => { for (let k = 0; k < n; k += 1) sounds.tone(f * (1.28 - 0.07 * k), { at: at + k * 0.125 + 0.02 * (k % 2), to: f * (0.86 - 0.05 * k), len: 0.1, level: 0.03, wave: 'sawtooth', band: 2300, q: 4, vib: [34, 26] }); };
    const midnight = () => state.hour >= 0 && state.hour < 1;
    return {
      group: g,
      line: () => {
        if (midnight() && state.mode === 'rest') return 'It is their hour. Do not cut in';
        return ['A crystal globe. Something in it giggled', 'They want out. They always want out', 'Do not name them. It hurts their feelings'][state.count % 3];
      },
      click(part, ctx) {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) {
          state.mode = 'crowd';
          state.left = 7;
          state.stir = 1;
          play.go(2.4, () => {});
          sounds.air(300, { to: 900, len: 1.3, level: 0.05, q: 1.6, attack: 0.4 });
          [0.62, 0.74, 0.9].forEach((at, k) => { sounds.struck(620 + 90 * k, { at, of: 'glass', len: 0.16, level: 0.035 }); sounds.thud(at, 0.03, 150); play.at(at, () => tip.push(0.25 * (k - 1 || 0.6))); });
          [[0.95, 560, 6], [1.3, 740, 5], [1.55, 430, 5]].forEach((v) => cackle(...v));
        }
        if (n === 1) {
          state.mode = 'chant';
          state.left = 6;
          state.want = 1;
          rift.rotation.y = state.yaw + 0.32 * (state.count % 2 ? -1 : 1);
          // Rocked from foot to foot, a knock at every landing.
          play.go(3.3, (p) => { state.rock = Math.sin(p * Math.PI * 9) * 0.1 * bump(p) ** 0.8; }, 0.45);
          for (let k = 1; k < 9; k += 1) sounds.struck(170 + 24 * (k % 2), { at: 0.45 + (k / 9) * 3.3, of: 'wood', level: 0.05 + 0.05 * bump(k / 9) });
          [0, 0, 3, 0, 5, 3, 1, 0].forEach((s, k) => [1, 1.5, 2.02].forEach((v) => sounds.tone(98 * v * 2 ** (s / 12), { at: 0.1 + k * 0.4, len: 0.42, level: 0.026, wave: 'sawtooth', band: 620, q: 3, attack: 0.05, vib: [6, 2] })));
          play.go(0.5, (p) => { state.crack = p; }, 1.7);
          [0, 0.07, 0.19, 0.3].forEach((d, k) => { sounds.struck(2100 + 640 * k, { at: 1.7 + d, of: 'glass', len: 0.5, level: 0.03 }); sounds.click(1.7 + d, 0.05, 4200); });
          sounds.tone(220, { at: 1.75, to: 330, len: 2, level: 0.03, attack: 0.5, vib: [7, 5] });
          play.go(0.9, (p) => { state.heal = ease(p); if (p === 1) { state.crack = 0; state.heal = 0; state.want = 0; } }, 3.7);
          sounds.tone(1400, { at: 3.7, to: 2800, len: 0.8, level: 0.014 });
          sounds.struck(1975, { at: 4.55, of: 'glass', len: 0.7, level: 0.03 });
        }
        if (n === 2) {
          state.mode = 'sulk';
          state.left = 13;
          state.stir = 0.45;
          state.want = 0;
          play.go(1.8, () => {});
          ctx?.say?.('Named, and mortally offended');
          // A gasp, and three sniffs, one after another.
          sounds.air(900, { to: 2400, len: 0.28, level: 0.05, q: 2, attack: 0.15 });
          [[0.75, 390], [1.1, 520], [1.5, 300]].forEach(([at, f]) => { sounds.air(1500, { at, to: 500, len: 0.16, level: 0.045, q: 1.4 }); sounds.tone(f, { at, to: f * 0.62, len: 0.2, level: 0.035, wave: 'sawtooth', band: 1100, q: 3 }); });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.05);
        const near = (rate) => 1 - Math.exp(-step * rate);
        state.hour = ctx.hour ?? 12;
        state.left = Math.max(0, state.left - Math.min(dt, 1));
        if (!state.left && !play.busy) state.mode = 'rest';
        const mode = state.mode === 'rest' && midnight() ? 'dance' : state.mode;
        // Where the owner is, round the globe: they keep to it.
        const eye = ctx.eye;
        if (eye && Math.hypot(eye.x, eye.z) > 0.01) { const to = Math.atan2(eye.x, eye.z); state.yaw += Math.atan2(Math.sin(to - state.yaw), Math.cos(to - state.yaw)) * near(5); }

        // The figures float upright in the observer's view, even when seen from above.
        const pitch = eye ? Math.atan2(eye.y - UP, Math.hypot(eye.x, eye.z)) : 0;
        vapour.rotation.set(-pitch, state.yaw, 0, 'YXZ');
        coven.rotation.y = -state.yaw;

        // The globe on its feet.
        const lean = state.rock + tip.tick(dt) * 0.03;
        const foot = lean > 0 ? -0.046 : 0.046;
        body.rotation.z = lean;
        body.position.set(foot * (1 - Math.cos(lean)), Math.abs(0.046 * Math.sin(lean)), 0);

        // The smoke.
        state.stir *= Math.exp(-step * 0.55);
        state.turn += step * (0.12 + 5.5 * state.stir + (mode === 'chant' ? 1.4 : 0) + (mode === 'dance' ? 0.6 : 0));
        state.glow += (state.want - state.glow) * near(2.2);
        for (const m of [bank, veil]) { m.uniforms.uT.value = t % 900; m.uniforms.uTurn.value = state.turn % TAU; m.uniforms.uStir.value = state.stir; m.uniforms.uGlow.value = state.glow * (0.85 + 0.15 * Math.sin(t * 9)); }
        const clear = mode === 'crowd' || mode === 'sulk' ? 0.35 : 1;
        veil.uniforms.uThin.value += (clear - veil.uniforms.uThin.value) * near(1.6);
        ember.material.opacity = 0.34 + 0.08 * Math.sin(t * 2.3) + 0.4 * state.glow;
        pool.material.opacity = 0.13 + 0.65 * state.glow;

        // The hags, each making for where the moment wants her.
        // While someone waits on the owner, the short one comes to the glass and raps on it.
        const knocks = mode === 'rest' && ctx.waiting && t % 7 < 2.4;
        if (knocks && t % 28 < 7 && t % 7 > 0.7 && state.knock !== Math.floor(t / 28)) { state.knock = Math.floor(t / 28); for (const at of [0, 0.18, 0.36]) sounds.struck(1250, { at, of: 'glass', len: 0.12, level: 0.02 }); }
        hags.forEach((o, k) => {
          const side = k - 1;
          let forward = 0;
          let [x, z, face, look, nod, lift, spread, y, quick] = [0, 0, 0, 0, 0, 0.5, 0.2, 0, 3];
          if (mode === 'rest' || mode === 'dance') {
            const fast = mode === 'dance';
            const a = t * (fast ? 1.5 : 0.16) + (k / 3) * TAU;
            const r = fast ? 0.0182 : 0.0172;
            [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
            face = a + (fast ? Math.PI + 0.9 * Math.sin(t * 3 + k * 2) : Math.PI * 0.62);
            lift = fast ? 2.5 + 0.35 * Math.sin(t * 6 + k * 2) : 0.95 + 0.14 * Math.sin(t * 1.4 + k * 2);
            spread = fast ? 1.05 : 0.12;
            nod = fast ? 0.2 * Math.sin(t * 6) : 0.12 + 0.1 * Math.sin(t * 1.1 + k * 2.4);
            y = fast ? 0.0032 * Math.abs(Math.sin(t * 6 + k * 1.05)) : 0;
            quick = fast ? 7 : 2.4;
            // One of them, now and then, looks up at whoever is looking in.
            if (!fast && Math.floor(t / 4) % 3 === k && t % 4 < 2.2) look = clamp(Math.atan2(Math.sin(state.yaw - face), Math.cos(state.yaw - face)), -1.5, 1.5);
            // Each in turn rises out of the mist, looming up against the glass.
            if (!fast && !knocks) {
              forward = ease(clamp((Math.cos(a - state.yaw) - 0.1) / 0.64));
              x = mix(x, Math.sin(state.yaw) * 0.012, 0.64 * forward);
              z = mix(z, Math.cos(state.yaw) * 0.012, 0.64 * forward);
              face += Math.atan2(Math.sin(state.yaw - face), Math.cos(state.yaw - face)) * forward;
              look *= 1 - forward;
              y = forward * (0.048 - o.h.scale.y * 0.0246 + 0.0015 * Math.sin(t * 1.4 + k));
              lift = mix(lift, 0.78 + 0.09 * Math.sin(t * 1.2 + k), forward);
              nod -= 0.13 * forward;
            }
            if (knocks) {
              const way = state.yaw + side * 2.1;
              [x, z, quick] = [Math.sin(way) * 0.021, Math.cos(way) * 0.021, 6];
              if (!side) [face, lift, spread, look, nod] = [state.yaw, 1.85 + 0.3 * Math.sin(t * 17), 0.1, 0, 0];
            }
          } else {
            let [across, deep] = [0, 0];
            if (mode === 'crowd') {
              [across, deep] = [side * 0.017, side ? 0.009 : 0.0195];
              face = state.yaw + side * 0.28;
              lift = 2.2 + 0.05 * Math.sin(t * 5 + k);
              spread = 0.75;
              nod = -0.12 + 0.16 * Math.sin(t * 17 + k * 2) * bump(clamp((7 - state.left - 0.8) / 2.2));
              look = side * -0.15 + 0.1 * Math.sin(t * 1.7 + k * 2);
              y = 0.0011 * Math.abs(Math.sin(t * 9 + k)) * clamp(state.left - 3);
              quick = 5;
            } else if (mode === 'chant') {
              [across, deep] = [side * 0.0172, side ? 0.002 : -0.009];
              face = state.yaw - side * 0.6;
              lift = 2.5 + 0.38 * Math.sin(t * TAU / 0.8);
              spread = 0.7;
              nod = -0.25 + 0.22 * Math.sin(t * TAU / 0.8 + 0.5);
              y = 0.0012 * Math.abs(Math.sin(t * TAU / 1.6));
              quick = 5;
            } else {
              // Backs turned, noses up and to one side; one steals a look, is seen, and turns again.
              [across, deep] = [side * 0.0168, side ? -0.002 : 0.004];
              face = state.yaw + Math.PI;
              look = 1.5;
              nod = -0.1;
              lift = 0.75;
              spread = -0.4;
              if (k === 2 && state.left < 7.5 && state.left > 6.1) [face, look, nod] = [state.yaw + 1.6, -1.2, 0.1];
              y = 0.0007 * bump(((13 - state.left) - 0.6 - k * 0.38) / 0.3);
              quick = 13 - state.left < k * 0.12 ? 0 : 6;
            }
            x = Math.cos(state.yaw) * across + Math.sin(state.yaw) * deep;
            z = Math.cos(state.yaw) * deep - Math.sin(state.yaw) * across;
          }
          const go = near(quick);
          o.x += (x - o.x) * go;
          o.z += (z - o.z) * go;
          o.face += Math.atan2(Math.sin(face - o.face), Math.cos(face - o.face)) * go;
          for (const [key, to] of [['look', look], ['nod', nod], ['lift', lift], ['spread', spread], ['y', y]]) o[key] += (to - o[key]) * near(quick * 2.2);
          o.h.position.set(o.x, o.y, o.z);
          o.h.rotation.set(0, o.face, 0.05 * Math.sin(t * 1.3 + k * 2.1));
          o.head.rotation.set(o.nod, o.look, 0, 'YXZ');
          const palm = o.sleeved.uniforms.uPalm;
          palm.value += ((mode === 'crowd' ? 1 : forward) - palm.value) * near(5);
          o.reach += (forward - o.reach) * near(5);
          o.head.scale.setScalar(1.15 + 0.8 * o.reach);
          // As she rises the folds trail down into the vapour, still joined at the shoulders.
          o.robe.scale.set(1 + 1.16 * o.reach, 1 + 0.64 * o.reach, 1 + 0.3 * o.reach);
          o.robe.position.y = 0.023 * (1 - o.robe.scale.y);
          o.arms.forEach((a, s) => {
            const sign = s ? 1 : -1;
            const flare = mix(o.spread * Math.cos(o.lift), 0.67, o.reach);
            a.rotation.set(-o.lift, sign * o.reach * 0.94, sign * flare, 'YZX');
            a.scale.setScalar(0.94 + 0.57 * o.reach);
          });
          o.eyes.scale.y = (t * 0.31 + k * 0.37) % 1 > 0.965 ? 0.1 : 1;
        });
        eyed.color.set('#E7FCFF').lerp(violet.color, state.glow * 0.7);

        // The crack runs, burns, and closes from its top.
        lines.forEach((m, k) => {
          const count = m.geometry.index.count;
          const run = clamp(state.crack * 1.8 - k * 0.22);
          m.visible = run > 0 && state.heal < 1;
          const from = Math.floor((state.heal * count) / 30) * 30;
          m.geometry.setDrawRange(from, Math.max(0, Math.floor((run * count) / 30) * 30 - from));
        });
        glows.forEach((s, k) => { s.material.opacity = 0.75 * clamp(state.crack * 3 - k) * clamp((1 - state.heal) * 3 - (2 - k)) * (0.8 + 0.2 * Math.sin(t * 23 + k)); });
      },
    };
  },
};
