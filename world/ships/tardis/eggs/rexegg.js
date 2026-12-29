// The egg under the console, kept in the warm by the roots of the heart: leathery, olive brown, 13 cm
// tall, curling feelers at its crown, on a nest of copper wire and a tea towel. A second chance.
// Click 1: it warms from inside, a shape turns over in it, and it rocks. Click 2: a crack runs round, a
// piece of shell is pushed out, and one round dark eye looks at the owner, follows them and blinks.
// Click 3: a small green claw feels round the edge, holds itself out, is offered nothing, draws the piece
// of shell back and shuts the door. It fits exactly. A hiccup. In flight it hums.
import {
  THREE, canvasTex, reliefOf, sheet, bar, weld, crew, hash, TAU,
  clamp, mix, ease, bump, out, back, mat, metals, put, group, shade, halo, motes, clockwork, spring, sounds,
} from './craft.js';

const TALL = 0.065;                                 // half its height
const WIDE = 0.054;                                 // half its width
const LAT = 0.36;                                   // how far up the door is
const COLS = 64;
const D = new THREE.Vector3(0, Math.sin(LAT), Math.cos(LAT));
const U = new THREE.Vector3(0, Math.cos(LAT), -Math.sin(LAT));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where the shell is in a direction from its middle, moved in by deep, and which way it faces there.
function shellAt(dir, deep = 0) {
  const s = clamp(dir.y, -1, 1);
  const c = Math.sqrt(Math.max(0, 1 - s * s));
  const round = Math.hypot(dir.x, dir.z) || 1;
  const [ox, oz] = [dir.x / round, dir.z / round];
  // The shoulders swell towards the crown. Use the same slope for the lid and its socket.
  const shoulder = Math.max(0, s);
  const width = 1 - 0.045 * s + 0.23 * shoulder ** 2;
  const slope = WIDE * (-s * width + c * c * (0.46 * shoulder - 0.045));
  const n = V(ox * TALL * c, -slope, oz * TALL * c).normalize();
  const r = WIDE * c * width;
  return { p: V(ox * r, TALL + TALL * s, oz * r).addScaledVector(n, -deep), n };
}
// The broken edge of the door: how far from the door's middle it runs, all the way round.
const jag = (k) => { const i = ((k % COLS) + COLS) % COLS; return 0.43 + [-0.035, 0.012, 0.04, 0.004][i % 4] * (0.6 + 0.8 * hash(Math.floor(i / 4) * 3.7)) + 0.035 * Math.sin((i / COLS) * TAU * 3 + 1); };
const way = (k, rho) => { const a = (k / COLS) * TAU; return D.clone().multiplyScalar(Math.cos(rho)).addScaledVector(U, Math.cos(a) * Math.sin(rho)).addScaledVector(V(1, 0, 0), Math.sin(a) * Math.sin(rho)); };

// A piece of the shell, laid out in rings round the door: the door itself or all the rest, its outer or inner face.
function piece(door, rows, deep) {
  const [position, normal, uv, index] = [[], [], [], []];
  const n = COLS + 1;
  for (let j = 0; j <= rows; j += 1) for (let k = 0; k <= COLS; k += 1) {
    const t = j / rows;
    const rho = door ? jag(k) * t : mix(jag(k), Math.PI, t ** 1.1);
    const at = shellAt(way(k, rho), deep);
    if (deep) at.n.negate();
    position.push(at.p.x, at.p.y, at.p.z);
    normal.push(at.n.x, at.n.y, at.n.z);
    // Project from the centre of the hatch so no grain pinches at the crown.
    const angle = TAU * k / COLS;
    uv.push(0.5 + Math.sin(angle) * rho / TAU, 0.5 + Math.cos(angle) * rho / TAU);
    if (j < rows && k < COLS) {
      const a = j * n + k;
      const [b, c, d] = [a + n, a + n + 1, a + 1];
      if (deep) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
  g.setIndex(index);
  return g;
}
// The thickness of the shell, seen along the break. Drawn from both sides.
const edge = (deep) => sheet(COLS, 1, (u, v) => { const k = Math.round(u * COLS); return shellAt(way(k, jag(k)), v * deep).p.toArray(); });

// Irregular patches of horn, raised grains and pits, matched in colour and relief.
function leather(pen, w, h, height) {
  pen.fillStyle = height ? '#696969' : '#7A6C5B';
  pen.fillRect(0, 0, w, h);
  const layer = (count, size, light, dark, depth) => {
    for (let i = 1; i <= count; i += 1) {
      const x = hash(i * 17.3 + size) * w;
      const y = hash(i * 4.9 + size) * h;
      const r = size * (0.35 + hash(i * 2.91) ** 2);
      const raised = hash(i * 3.6) > 0.38;
      const ink = height ? (raised ? '255,255,255' : '0,0,0') : raised ? light : dark;
      const fade = clamp(10 - 21 * Math.hypot(x / w - 0.5, y / h - 0.5));
      if (!fade) continue;
      const opacity = fade * depth * (0.32 + 0.68 * hash(i * 7.8));
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + ink + ',' + opacity + ')');
      g.addColorStop(0.55, 'rgba(' + ink + ',' + opacity * 0.67 + ')');
      g.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = g;
      pen.beginPath();
      pen.ellipse(x, y, r, r * (0.55 + 0.44 * hash(i * 1.77)), TAU * hash(i), 0, TAU);
      pen.fill();
    }
  };
  layer(205, 45, '146,132,108', '66,54,42', 0.5);
  layer(3900, 7, '178,160,136', '58,46,36', 0.45);
  layer(6400, 2.2, '222,208,186', '46,36,28', 0.56);
}

export default {
  id: 'rexegg',
  line: 'A second chance. Keep warm',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const still = crew(g);
    shade(g, 0.085, 0.08, 0.7).material.polygonOffset = false;

    // The tea towel, checked and hemmed, pushed up into a ring by what lies on it.
    const check = canvasTex(512, 512, (pen, w) => {
      pen.fillStyle = '#EDE4CE'; pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 8; k += 1) for (const flip of [0, 1]) {
        pen.fillStyle = 'rgba(176,58,44,0.62)';
        const x = 26 + k * 62;
        if (flip) { pen.fillRect(0, x, w, 17); pen.fillRect(0, x + 23, w, 4); } else { pen.fillRect(x, 0, 17, w); pen.fillRect(x + 23, 0, 4, w); }
      }
      for (let k = 0; k < 128; k += 1) { pen.fillStyle = k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(70,40,20,0.10)'; pen.fillRect(k * 4, 0, 2, w); pen.fillRect(0, k * 4, w, 2); }
      pen.strokeStyle = 'rgba(120,80,50,0.7)'; pen.lineWidth = 2; pen.setLineDash?.([7, 5]); pen.strokeRect(11, 11, w - 22, w - 22);
      const under = pen.createRadialGradient(w / 2, w / 2, 40, w / 2, w / 2, 205);
      under.addColorStop(0, 'rgba(38,18,8,0.92)'); under.addColorStop(0.55, 'rgba(50,24,10,0.62)'); under.addColorStop(1, 'rgba(60,30,12,0)');
      pen.fillStyle = under; pen.fillRect(0, 0, w, w);
    });
    const towelAt = (u, v, lift = 0) => {
      const [x, z] = [(u - 0.5) * 0.2, (v - 0.5) * 0.186];
      const [r, a] = [Math.hypot(x, z), Math.atan2(x, z)];
      const folds = 0.5 + 0.5 * Math.sin(a * 7 + r * 60) * Math.cos(a * 3 + 1);
      const y = 0.0022 + 0.015 * Math.exp(-(((r - 0.068) / 0.017) ** 2)) * (0.45 + 0.75 * folds) + 0.006 * clamp((r - 0.075) / 0.04) * (0.5 + 0.5 * Math.sin(a * 9 + 2));
      const pull = 1 - 0.07 * folds * clamp(r / 0.08);
      return [x * pull * Math.cos(0.3) + z * pull * Math.sin(0.3), y + lift, z * pull * Math.cos(0.3) - x * pull * Math.sin(0.3)];
    };
    put(g, sheet(26, 26, (u, v) => towelAt(u, 1 - v)), mat('#C9BEAC', { map: check, rough: 0.95, side: THREE.DoubleSide }));

    // The nest: copper wire wound round by something patient, its ends left in curls.
    const copper = metals.copper();
    for (let k = 0; k < 12; k += 1) {
      const [r0, y0, sq, tilt] = [mix(0.025, 0.0575, (k / 11) ** 0.55) + 0.003 * hash(k * 2.1), 0.0055 + 0.0245 * (k / 11), 0.93 + 0.12 * hash(k * 5), hash(k * 7) * TAU];
      const points = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU; const r = r0 * (1 + 0.05 * Math.sin(a * 3 + k * 2) + 0.03 * Math.sin(a * 5 + k)); return [Math.sin(a) * r * sq, y0 + 0.0042 * Math.sin(a * 2 + tilt) + 0.0028 * Math.sin(a * 5 + k * 3), Math.cos(a) * r]; });
      still.put(copper, bar(points, 0.00115 + 0.0004 * hash(k), 38, 4, { closed: true }));
    }
    for (const [a0, s] of [[0.75, 1], [-1.15, -1], [2.7, 1]]) still.put(copper, bar(Array.from({ length: 22 }, (_, i) => { const p = i / 21; const w = p * 15; const r = 0.0545 + 0.0185 * p; return [Math.sin(a0 + s * p * 0.5) * r + Math.cos(w) * 0.0035 * p, 0.0265 + Math.sin(w) * 0.0035 * p - 0.003 * p, Math.cos(a0 + s * p * 0.5) * r]; }), 0.0009, 40, 4));
    still.done();

    // The egg, rocking on its foot.
    const egg = group(g, [0, 0.0038, 0], [-0.05, 0, 0.045]);
    const uniforms = { uWarm: { value: 0 }, uTurn: { value: 0 }, uFace: { value: 0 }, uShape: { value: 0 } };
    const skinMat = mat('#A3978A', {
      map: canvasTex(640, 640, (pen, w, h) => leather(pen, w, h, false)),
      relief: reliefOf(640, 640, (pen, w, h) => leather(pen, w, h, true), 3.8),
      rough: 0.38, shine: 0.75,
    });
    // Light from inside it, and against the light the one who lives there, curled up.
    skinMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEgg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEgg = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEgg; uniform float uWarm; uniform float uTurn; uniform float uFace; uniform float uShape;').replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'vec2 q = vec2(vEgg.x * cos(uFace) - vEgg.z * sin(uFace), vEgg.y - 0.060) / 0.030;',
        'float gone = length(q * vec2(0.75, 0.52));',
        'q = mat2(cos(uTurn), sin(uTurn), -sin(uTurn), cos(uTurn)) * q;',
        'float body = length((q - vec2(-0.12, -0.25)) * vec2(1.0, 0.82)) - 0.62;',
        'float head = min(length((q - vec2(0.34, 0.62)) * vec2(1.0, 1.15)) - 0.36, length((q - vec2(0.74, 0.48)) * vec2(0.8, 1.5)) - 0.23);',
        'float tail = max(abs(length(q - vec2(0.05, -0.1)) - 0.98) - 0.09 * smoothstep(-1.1, 0.7, -q.y + q.x * 0.4), q.y - 0.1);',
        'float arm = length((q - vec2(0.55, 0.02)) * vec2(0.6, 1.6)) - 0.17;',
        'float dark = uShape * (1.0 - smoothstep(-0.05, 0.12, min(min(body, head), min(tail, arm))));',
        'float light = exp(-gone * gone * 0.8) * (0.35 + 0.65 * diffuseColor.g);',
        'float through = exp(-uWarm * light * 5.5);',
        'diffuseColor.rgb *= through;',
        'totalEmissiveRadiance *= through;',
        'totalEmissiveRadiance += uWarm * light * mix(vec3(1.5, 0.40, 0.045), vec3(0.13, 0.022, 0.008), dark);',
      ].join('\n'));
    };
    skinMat.customProgramCacheKey = () => 'rexegg';
    const lining = mat('#D8C6A8', { rough: 0.7, shine: 0.5, side: THREE.DoubleSide });
    const inside = mat('#4A2A1C', { rough: 0.8, shine: 0.35, glow: '#3A1404', power: 0.5 });
    put(egg, piece(false, 20, 0), skinMat);
    put(egg, piece(false, 4, 0.0019), inside);
    put(egg, edge(0.0019), lining);
    const C = shellAt(D).p;
    const door = group(egg, C.toArray());
    const lid = group(door, C.clone().negate().toArray());
    put(lid, piece(true, 4, 0), skinMat);
    put(lid, piece(true, 2, 0.0019), lining);
    put(lid, edge(0.0019), lining);
    const lie = { p: V(0.005, 0.0435, 0.0675), r: [0.06, 0.12, -0.32] };

    // The crack, which runs round the door before it gives.
    const crack = put(egg, sheet(COLS, 1, (u, v) => { const k = Math.round(u * COLS); return shellAt(way(k + 9, jag(k + 9) + (v - 0.5) * 0.02), -0.00025).p.toArray(); }), mat('#1C1410', { rough: 1, side: THREE.DoubleSide, shine: 0.1 }));
    crack.visible = false;

    // Feelers arch away from separate roots. The tips trail behind the
    // bends, so sway is weighted by distance along the stem, not by height.
    const flesh = mat('#FFFFFF', { rough: 0.37, shine: 0.6, tinted: true });
    const tufts = [];
    const roots = [];
    const curls = [
      [-0.46, -0.1, [-9, 15, -4], [-8, 24, -8], [9, 25, -10], [26, 20, -6], [31, 16, -2]],
      [0.18, -0.35, [12, 15, -7], [31, 19, -11], [54, 10, -9], [63, 7, -3], [62, 4, 1]],
      [0.58, 0.24, [8, 12, 5], [20, 13, 8], [32, 7, 7]],
      [-0.15, 0.42, [-6, 12, 4], [-5, 18, 12], [2, 16, 22], [6, 13, 25]],
    ];
    curls.forEach(([x, z, ...bends], k) => {
      const from = shellAt(V(x, 1, z).normalize(), 0.0015).p;
      const line = [from.toArray(), ...bends.map(([dx, dy, dz]) => [from.x + dx / 1000, from.y + dy / 1000, from.z + dz / 1000])];
      const stem = bar(line, (v) => 0.00095 + 0.0016 * (1 - v) ** 1.6 + 0.0014 * (1 - v) ** 12 + 0.00019 * Math.sin(16 * v), 22, 7);
      const tip = new THREE.SphereGeometry(0.00105, 8, 5).translate(...line.at(-1));
      for (const part of [stem, tip]) {
        tufts.push(part);
        for (let i = 0; i < part.attributes.position.count; i += 1) {
          const weight = part === tip ? 1 : Math.floor(i / 8) / 22;
          roots.push([Math.atan2(x, z), weight ** 1.5, k]);
        }
      }
    });
    const weed = put(egg, weld(tufts), flesh);
    // One of the four is pale, as if it had grown last.
    const inks = ['#5A392D', '#643F32', '#DDB296', '#543529'].map((ink) => new THREE.Color(ink).toArray());
    weed.geometry.setAttribute('color', new THREE.Float32BufferAttribute(roots.flatMap(([, , k]) => inks[k]), 3));
    const sea = weed.geometry.attributes.position;
    sea.setUsage(THREE.DynamicDrawUsage);
    const dry = Float32Array.from(sea.array);

    // Who lives there: a green face, too close to the hole to see more of than an eye.
    const hide = canvasTex(256, 256, (pen, w) => {
      pen.fillStyle = '#6E9A4C'; pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 420; k += 1) { const [x, y, r] = [hash(k * 1.7) * w, hash(k * 3.3) * w, 3 + 5 * hash(k)]; pen.fillStyle = hash(k * 9) > 0.5 ? 'rgba(170,205,112,0.45)' : 'rgba(38,72,34,0.45)'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); }
    });
    const green = mat('#FFFFFF', { map: hide, rough: 0.45, shine: 0.9 });
    const head = group(egg, C.clone().addScaledVector(D, -0.027).toArray(), [-LAT * 0.6, 0, 0]);
    put(head, weld([
      new THREE.SphereGeometry(0.029, 28, 16).scale(1.05, 0.95, 0.56),
      new THREE.TorusGeometry(0.0114, 0.0032, 8, 26).translate(0, 0.001, 0.0135),
    ]), green);
    const gaze = group(head, [0, 0.001, 0.0118]);
    const iris = canvasTex(256, 128, (pen, w, h) => {
      pen.fillStyle = '#150C06'; pen.fillRect(0, 0, w, h);
      const [cx, cy] = [w / 2, h / 2];
      const ring = pen.createRadialGradient(cx, cy, 10, cx, cy, 44);
      ring.addColorStop(0, '#050302'); ring.addColorStop(0.56, '#080402'); ring.addColorStop(0.62, '#7A3C0C'); ring.addColorStop(0.82, '#E09A30'); ring.addColorStop(0.93, '#6A340C'); ring.addColorStop(1, '#150C06');
      pen.fillStyle = ring; pen.beginPath(); pen.arc(cx, cy, 44, 0, TAU); pen.fill();
      for (let k = 0; k < 40; k += 1) { const a = (k / 40) * TAU; pen.strokeStyle = 'rgba(50,20,4,0.5)'; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); pen.lineTo(cx + Math.cos(a) * 41, cy + Math.sin(a) * 41); pen.stroke(); }
    });
    const ball = put(gaze, new THREE.SphereGeometry(0.0102, 26, 16).rotateY(-Math.PI / 2), mat('#FFFFFF', { map: iris, rough: 0.06, shine: 1.5 }));
    put(head, new THREE.SphereGeometry(0.00105, 10, 8), mat('#FFFFFF', { glow: '#FFF2DC', power: 1.6 }), [-0.0034, 0.0052, 0.0201]);
    const half = (top) => new THREE.SphereGeometry(0.0109, 22, 7, 0, TAU, top ? 0 : Math.PI / 2, Math.PI / 2);
    const lids = [put(head, half(true), green, [0, 0.001, 0.0118]), put(head, half(false), green, [0, 0.001, 0.0118])];
    lids.forEach((l) => { l.material = mat('#D8F0B0', { map: hide, rough: 0.5, side: THREE.DoubleSide }); });
    head.visible = false;

    // The claw: a forearm, a palm, three fingers and a thumb, each with its small nail.
    const hand = group(egg);
    put(hand, weld([
      bar([[0, 0, 0.001], [0, -0.0006, -0.012], [0, -0.001, -0.042]], (v) => 0.0029 + 0.0016 * v, 8, 10),
      new THREE.SphereGeometry(0.0043, 16, 12).scale(1.12, 0.72, 1.1).translate(0, 0, 0.002),
    ]), green);
    const nail = mat('#EFE3C4', { rough: 0.25, shine: 1.2 });
    const fingers = [[-0.0031, 0.34], [0, 0], [0.0031, -0.34]].map(([x, turn]) => {
      const root = group(hand, [x, 0.0004, 0.0052], [0, -turn, 0]);
      put(root, bar([[0, 0, -0.001], [0, 0.0014, 0.0035], [0, 0.0006, 0.0078]], (v) => 0.0017 - 0.0004 * v, 7, 8), green);
      put(root, bar([[0, 0.0006, 0.0074], [0, 0.0002, 0.0098], [0, -0.0017, 0.0119]], (v) => 0.00125 * (1 - v) + 0.00012, 5, 7), nail);
      return root;
    });
    hand.scale.setScalar(1.12);
    hand.visible = false;
    const den = C.clone().addScaledVector(D, -0.03).add(V(0.007, -0.017, 0));
    const reach = den.clone();
    // The hand at a place, its arm coming from inside; roll turns the palm, curl shuts the fingers.
    const lay = (p, roll, curl) => {
      reach.copy(p);
      hand.position.copy(p);
      const d = p.clone().sub(den).normalize();
      hand.rotation.set(-Math.asin(clamp(d.y, -1, 1)), Math.atan2(d.x, d.z), roll, 'YXZ');
      fingers.forEach((f, k) => { f.rotation.x = curl * (0.9 + 0.12 * k); });
    };
    // Through places given as [when, place, roll, curl], easing into each.
    const act = (stops, p) => {
      let k = 0;
      while (k < stops.length - 2 && p > stops[k + 1][0]) k += 1;
      const [a, b] = [stops[k], stops[k + 1]];
      const e = ease(clamp((p - a[0]) / (b[0] - a[0])));
      lay(a[1].clone().lerp(b[1], e), mix(a[2], b[2], e), mix(a[3], b[3], e));
    };

    const glow = halo(egg, '#FF9038', 0.24, [0, 0.062, 0.02], 0);
    const puff = motes(egg, 14, '#FFC070');
    const state = { n: 0, warm: 0, want: 0, open: false, shut: 1, look: [0, 0], blink: 9, hum: 0, knock: 0, puff: 1 };
    const rock = spring(0, 13, 0.13);
    const nod = spring(0, 15, 0.16);
    const place = (p) => {                          // the door: 0 shut, 1 lying in front of the egg
      const lift = bump(p ** 0.6);
      door.position.lerpVectors(C, lie.p, p);
      door.position.z += 0.017 * lift + 0.007 * clamp(p * 9) * (1 - p);
      door.rotation.set(lie.r[0] * p - 0.35 * lift, lie.r[1] * p, lie.r[2] * p);
    };

    const stir = () => {
      const again = state.n > 3;
      state.want = 1;
      [0, 0.24, 0.95, 1.2, 1.9, 2.15].forEach((at, k) => sounds.tone(k % 2 ? 58 : 66, { at, to: 40, len: 0.2, level: 0.13 }));
      sounds.tone(180, { at: 0.5, to: 330, len: 2.2, level: 0.02, wave: 'triangle', attack: 0.8, vib: [5, 5] });
      play.go(1.9, (p) => { uniforms.uTurn.value = (again ? -1 : 1) * TAU * back(ease(p)); }, 1.0);
      for (const [at, v] of [[1.25, 1.5], [1.75, -2.1], [2.35, 2.5]]) play.at(at, () => { rock.push(again ? -v : v); nod.push(v * 0.4); sounds.struck(300 + 40 * at, { of: 'wood', level: 0.06, len: 0.8 }); sounds.air(900, { to: 500, len: 0.12, level: 0.03 }); });
      sounds.tone(520, { at: 3.1, to: 690, len: 0.16, level: 0.03, wave: 'triangle', attack: 0.03 });
      sounds.tone(640, { at: 3.3, to: 420, len: 0.3, level: 0.03, wave: 'triangle', attack: 0.03 });
      play.at(4.4, () => { state.want = 0; });
    };
    const peep = () => {
      crack.visible = true;
      crack.geometry.setDrawRange(0, 0);
      let ticks = 0;
      play.go(1.2, (p) => {
        const n = Math.floor(p * 9);
        crack.geometry.setDrawRange(0, Math.floor((n / 9) * COLS) * 6);
        if (n > ticks) { ticks = n; rock.push((n % 2 ? 1 : -1) * 0.35); sounds.click(0, 0.05, 1700 + 300 * hash(n)); sounds.air(3800, { len: 0.03, level: 0.03 }); }
      });
      play.at(1.45, () => { crack.visible = false; head.visible = true; state.open = true; state.want = 0.28; nod.push(0.9); sounds.struck(620, { of: 'glass', level: 0.03, len: 0.2 }); sounds.struck(240, { of: 'wood', level: 0.08 }); });
      play.go(0.75, (p) => { place(p < 1 ? out(p) : 1); if (p === 1) { sounds.struck(410, { of: 'wood', level: 0.06, len: 0.7 }); sounds.struck(1900, { of: 'tin', level: 0.012, len: 0.5 }); } }, 1.45);
      play.go(0.7, (p) => { state.shut = 1 - ease(p); }, 2.25);
      sounds.tone(700, { at: 2.7, to: 980, len: 0.14, level: 0.035, wave: 'triangle', attack: 0.02 });
      sounds.tone(900, { at: 2.9, to: 1250, len: 0.22, level: 0.035, wave: 'triangle', attack: 0.02, vib: [18, 30] });
      play.at(3.3, () => { state.blink = 0; });
    };
    const shutUp = (eye) => {
      const again = state.n > 3;
      const rim = (a, r = 0.98, off = 0.0045) => { const k = (a / TAU) * COLS; return shellAt(way(k, jag(Math.round(k)) * r), -off).p; };
      const ask = V(0.009 + 0.05 * Math.tan(eye ? clamp(Math.atan2(eye.x, eye.z), -0.5, 0.4) : 0), 0.079, 0.077);   // out to the owner
      const stops = [
        [0, den.clone().addScaledVector(D, 0.012), 0, 0.2], [0.1, rim(1.75), 0.5, 0.9], [0.17, rim(2.05), 0.4, 0.4], [0.24, rim(2.4), 0.3, 0.95],
        [0.33, ask, Math.PI, -0.1], [0.4, ask.clone().add(V(0, 0.002, 0.003)), Math.PI, 0.35], [0.46, ask, Math.PI, -0.15], [0.55, ask.clone().add(V(0, -0.003, 0)), Math.PI, 0.5],
        [0.66, V(0.004, 0.0695, lie.p.z + 0.0025), 0.1, -0.1], [0.72, V(0.004, 0.0695, lie.p.z + 0.002), 0.1, 0.85], [1, C.clone().addScaledVector(D, 0.012).add(V(0.003, 0.004, 0)), 0.1, 0.85],
      ];
      hand.visible = true;
      play.go(5.2, (p) => { act(stops, p); });
      [0.5, 0.85, 1.2].forEach((at) => sounds.ratchet(3, 0.045, { at, level: 0.022, f: 3300 }));
      sounds.tone(560, { at: 1.8, to: 860, len: 0.3, level: 0.035, wave: 'triangle', attack: 0.05 });
      sounds.tone(700, { at: 2.75, to: 380, len: 0.45, level: 0.03, wave: 'triangle', attack: 0.05 });
      sounds.air(1300, { at: 3.8, to: 2300, len: 1.3, level: 0.022, attack: 0.3, q: 2 });
      play.at(2.45, () => { state.blink = 0; });
      play.go(1.45, (p) => {
        // Drawn up by its edge, then the hand slips in behind it.
        const e = ease(p);
        place(1 - e * 0.84);
        if (p > 0.55) { const q = ease((p - 0.55) / 0.45); lay(reach.clone().lerp(den, q), 0.1, 0.85); state.shut = q; }
        if (p === 1) hand.visible = false;
      }, 3.78);
      play.go(0.2, (p) => { place(0.16 * (1 - p * p)); if (p === 1) { place(0); door.position.copy(C); head.visible = false; state.open = false; state.want = 0; nod.push(-1.2); sounds.struck(330, { of: 'wood', level: 0.11 }); sounds.click(0.01, 0.05, 2300); } }, 5.45);
      const hic = 6.7;
      play.at(hic, () => { state.warm = 1.1; nod.push(-1.9); rock.push(1.3); state.puff = 0; });
      play.go(0.3, (p) => { egg.position.y = 0.0038 + 0.009 * bump(p); if (p === 1) sounds.struck(260, { of: 'wood', level: 0.08 }); }, hic);
      sounds.tone(420, { at: hic, to: 1250, len: 0.09, level: 0.07, wave: 'triangle' });
      sounds.tone(300, { at: hic + 0.1, to: 210, len: 0.07, level: 0.04, wave: 'triangle' });
      // Later times, it knocks from inside: good night.
      if (again) for (const at of [8.1, 8.4]) play.at(at, () => { nod.push(0.6); sounds.struck(480, { of: 'wood', level: 0.08 }); });
      play.at(again ? 8.8 : 7.6, () => {});
    };

    const look = V(0, 0, 0);
    return {
      group: g,
      line: () => ['A second chance. Keep warm', 'Someone turned over in there', 'It is looking at you', 'Not today, thank you'][state.n === 0 ? 0 : ((state.n - 1) % 3) + 1],
      click(part, ctx) {
        if (play.busy) return;
        state.n += 1;
        [stir, peep, shutUp][(state.n - 1) % 3](ctx?.eye);
      },
      frame(t, dt, ctx) {
        const step = clamp(dt, 0, 0.1);
        play.tick(t);
        const flying = ctx.phase !== undefined && ctx.phase !== 'docked';
        egg.rotation.z = 0.045 + rock.tick(step) * 0.9;
        egg.rotation.x = -0.05 + nod.tick(step) * 0.6 + (flying ? Math.sin(t * 38) * 0.0016 : 0);
        // Warmth: a slow breath at rest, a throb in flight.
        const beat = flying ? 0.55 + 0.17 * Math.sin(t * 2.1) : 0.05 + 0.035 * Math.sin(t * 0.9);
        state.warm += (Math.max(state.want, beat) - state.warm) * (1 - Math.exp(-step * 2.4));
        uniforms.uWarm.value = state.warm ** 1.7 * (1 + 0.1 * Math.sin(t * 6.6));
        uniforms.uShape.value = clamp(state.warm * 1.6);
        glow.material.opacity = 0.2 * state.warm;
        if (ctx.eye) uniforms.uFace.value = Math.atan2(ctx.eye.x, ctx.eye.z);
        if (flying && t > state.hum) {
          state.hum = t + 3.4;
          sounds.tone(110, { len: 3.6, level: 0.022, wave: 'triangle', attack: 1.2, vib: [2.1, 1.5] });
          sounds.tone(165, { len: 3.4, level: 0.012, attack: 1.4, vib: [1.7, 1.2] });
        }
        // Someone is waiting to be answered: it knocks from inside, now and then.
        if (ctx.waiting && !play.busy && !state.open && t > state.knock) {
          state.knock = t + 16;
          for (const at of [0.1, 0.38]) play.at(at, () => { nod.push(0.5); sounds.struck(480, { of: 'wood', level: 0.05 }); });
        }
        // The fronds stir, and more when it does.
        const pace = 1 + state.warm * 0.35;
        for (let i = 0; i < roots.length; i += 1) {
          const [a, h, k] = roots[i];
          const [sx, sz] = [Math.sin(t * 1.1 + a * 1.4 + h * 1.3) + 0.4 * Math.sin(t * 2.3 + k), Math.cos(t * 0.9 + a * 1.1 + h) + 0.4 * Math.sin(t * 1.9 + k * 2)];
          sea.array[i * 3] = dry[i * 3] + sx * h * 0.0026 * pace;
          sea.array[i * 3 + 1] = dry[i * 3 + 1] - h * 0.0006 * (sx * sx + sz * sz);
          sea.array[i * 3 + 2] = dry[i * 3 + 2] + sz * h * 0.0026 * pace;
        }
        sea.needsUpdate = true;
        // The eye goes to the owner a little late, and blinks when it likes.
        if (head.visible) {
          head.updateWorldMatrix(true, false);
          if (ctx.eye) {
            look.copy(ctx.eye);
            g.localToWorld(look);
            head.worldToLocal(look);
            look.sub(gaze.position);
          } else look.set(0, 0, 1);
          const [yaw, pitch] = [clamp(Math.atan2(look.x, look.z), -0.62, 0.62), clamp(Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.45, 0.5)];
          const k = 1 - Math.exp(-step * 9);
          state.look[0] += (yaw - state.look[0]) * k;
          state.look[1] += (pitch - state.look[1]) * k;
          gaze.rotation.set(-state.look[1], state.look[0], 0, 'YXZ');
          state.blink += step;
          if (state.blink > 3.6 + 2 * hash(Math.floor(t / 5))) state.blink = 0;
          const shut = Math.max(state.shut, state.blink < 0.24 ? bump(state.blink / 0.24) : 0);
          lids[0].rotation.x = mix(-0.82 - state.look[1] * 0.35, 0.22, shut);
          lids[1].rotation.x = mix(0.8, 0.2, shut);
        }
        // What comes of the hiccup: a few warm sparks from its crown.
        state.puff = Math.min(1, state.puff + step / 1.5);
        for (let k = 0; k < puff.n; k += 1) {
          const p = state.puff;
          const a = hash(k * 3) * TAU;
          const r = 0.004 + 0.02 * out(p) * (0.4 + hash(k * 7));
          puff.set(k, Math.sin(a + p) * r, 0.138 + 0.05 * out(p) * (0.4 + 0.8 * hash(k * 5)), Math.cos(a + p) * r, 0.007, p < 1 ? (1 - p) ** 1.5 : 0);
        }
        puff.done();
      },
    };
  },
};
