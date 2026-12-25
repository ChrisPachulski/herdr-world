// A small picture behind a curtain, stood on the gallery's long bench by whoever was dusting it: a gilt
// tabernacle frame a hand and a half high. The cord draws the curtain. The picture looks flat until it is
// touched; then it goes back for miles, snow blowing in it, and someone in it turns round and waves.
// Touched again it lets a leaf out into the room. A sonic shows what was painted over.
import { THREE, TAU, hash, clamp, smooth, lerp, brass, gold, cloth, own, group, words, rope, slab, turned, weld, heightTex, canvasTex, unpointed, SERIF, braid } from './bits.js';
import { sheet, bend } from '../kit.js';

const W = 0.112, H = 0.15;                            // the picture
const N = 26, M = 14;                                 // a curtain's quads

// The four layers of the picture on one canvas, far to near, each a quarter of it: the burning sky and its two
// suns; the mountains and the glass citadel; the hill with its barn and one bare tree; and grass.
function layers(pen, w, h) {
  const q = h / 4;
  const dab = (x, y, l, a, color, wide) => {
    pen.strokeStyle = color;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
    pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    pen.stroke();
  };
  pen.clearRect(0, 0, w, h);
  pen.lineCap = 'round';
  const sky = pen.createLinearGradient(0, 0, 0, q);
  for (const [at, color] of [[0, '#5A1C24'], [0.35, '#B23A1E'], [0.62, '#EE7A28'], [0.8, '#FFC868'], [1, '#F8D890']]) sky.addColorStop(at, color);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, q);
  for (let k = 0; k < 900; k += 1) {
    const y = hash(k * 2.3) * q, x = hash(k * 3.7) * w;
    const warm = y / q;
    dab(x, y, 8 + 16 * hash(k), Math.sin(x * 0.012 + y * 0.02) * 0.4, `hsla(${8 + 36 * warm + 12 * hash(k * 5)}, ${72 + 20 * hash(k * 7)}%, ${22 + 48 * warm + 14 * hash(k * 9)}%, 0.4)`, 2.4);
  }
  for (const [x, y, r] of [[0.7, 0.5, 26], [0.81, 0.6, 13]]) {
    const g = pen.createRadialGradient(x * w, y * q, r * 0.3, x * w, y * q, r * 3);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.32, 'rgba(255,236,170,0.9)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, q);
  }
  // Mountains, and the citadel in its bowl of glass.
  pen.save();
  pen.translate(0, q);
  pen.beginPath();
  pen.rect(0, 0, w, q);
  pen.clip();
  for (const [base, tone, seed] of [[0.56, '#7E3432', 1], [0.68, '#5A2230', 2]]) {
    pen.fillStyle = tone;
    pen.beginPath();
    pen.moveTo(0, q);
    for (let x = 0; x <= w; x += 6) pen.lineTo(x, q * (base - 0.13 * Math.abs(Math.sin(x * 0.011 + seed * 2)) - 0.06 * Math.abs(Math.sin(x * 0.037 + seed)) - 0.015 * hash(x + seed)));
    pen.lineTo(w, q);
    pen.fill();
    for (let k = 0; k < 160; k += 1) dab(hash(k + seed) * w, q * (base - 0.04 + 0.3 * hash(k * 3)), 9, 0.9, 'rgba(255,170,110,0.13)', 2);
  }
  const cx = w * 0.4, foot = q * 0.72;
  for (let k = 0; k < 13; k += 1) {
    const off = (k - 6) * 11.5, tall = 96 * Math.exp(-(((k - 6) / 4.2) ** 2)) * (0.75 + 0.4 * hash(k * 4.1));
    const g = pen.createLinearGradient(cx + off - 6, 0, cx + off + 6, 0);
    g.addColorStop(0, '#FFE2A0');
    g.addColorStop(0.45, '#E08A3C');
    g.addColorStop(1, '#7A2E1E');
    pen.fillStyle = g;
    pen.beginPath();
    pen.moveTo(cx + off - 6, foot);
    pen.lineTo(cx + off - 2.4, foot - tall * 0.7);
    pen.lineTo(cx + off, foot - tall);
    pen.lineTo(cx + off + 2.4, foot - tall * 0.7);
    pen.lineTo(cx + off + 6, foot);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(255,240,210,0.65)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(cx, foot, 104, Math.PI, TAU);
  pen.stroke();
  pen.fillStyle = 'rgba(255,220,170,0.12)';
  pen.fill();
  pen.strokeStyle = 'rgba(255,255,240,0.7)';
  pen.lineWidth = 4;
  pen.beginPath();
  pen.arc(cx, foot, 97, Math.PI * 1.12, Math.PI * 1.32);
  pen.stroke();
  pen.restore();
  // The hill, the barn and the tree.
  pen.save();
  pen.translate(0, q * 2);
  pen.beginPath();
  pen.rect(0, 0, w, q);
  pen.clip();
  const hill = (x) => q * (0.8 - 0.1 * Math.sin((x / w) * 3 + 0.4));
  pen.fillStyle = '#7A2A1C';
  pen.beginPath();
  pen.moveTo(0, q);
  for (let x = 0; x <= w; x += 6) pen.lineTo(x, hill(x));
  pen.lineTo(w, q);
  pen.fill();
  for (let k = 0; k < 420; k += 1) { const x = hash(k * 1.9) * w; dab(x, hill(x) + 2 + hash(k * 3.1) * q * 0.2, 5, -1.2 + hash(k) * 0.5, `hsla(${6 + 22 * hash(k * 5)}, 62%, ${20 + 26 * hash(k * 7)}%, 0.7)`, 1.8); }
  const bx = w * 0.72, by = hill(bx) + 6;
  pen.fillStyle = '#3E2418';
  pen.fillRect(bx - 34, by - 40, 68, 42);
  pen.fillStyle = '#8E5030';
  pen.beginPath();
  pen.moveTo(bx - 42, by - 38);
  pen.lineTo(bx - 14, by - 66);
  pen.lineTo(bx + 32, by - 66);
  pen.lineTo(bx + 42, by - 38);
  pen.fill();
  for (let k = 0; k < 9; k += 1) { pen.fillStyle = k % 2 ? '#5A3420' : '#4A2A1A'; pen.fillRect(bx - 34 + k * 7.6, by - 38, 6.6, 40); }
  pen.fillStyle = '#FFC45A';
  pen.fillRect(bx - 7, by - 26, 14, 28);
  pen.strokeStyle = '#1E0E0A';
  const branch = (x, y, l, a, wide) => {
    if (l < 5) return;
    const [ex, ey] = [x + Math.cos(a) * l, y + Math.sin(a) * l];
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(ex, ey);
    pen.stroke();
    branch(ex, ey, l * 0.72, a - 0.42 - 0.3 * hash(l), wide * 0.66);
    branch(ex, ey, l * 0.68, a + 0.38 + 0.3 * hash(l + 2), wide * 0.62);
  };
  branch(w * 0.17, hill(w * 0.17) + 6, 38, -1.5, 7);
  pen.restore();
  // The near grass, long and red.
  pen.save();
  pen.translate(0, q * 3);
  pen.beginPath();
  pen.rect(0, 0, w, q);
  pen.clip();
  for (let k = 0; k < 900; k += 1) {
    const x = hash(k * 2.9) * (w + 40) - 20, tall = (0.1 + 0.2 * hash(k * 4.3)) * q;
    pen.strokeStyle = `hsl(${2 + 20 * hash(k * 5.7)}, ${60 + 25 * hash(k * 2.1)}%, ${14 + 30 * hash(k * 6.1)}%)`;
    pen.lineWidth = 1.4 + 2 * hash(k);
    pen.beginPath();
    pen.moveTo(x, q);
    pen.quadraticCurveTo(x + 4, q - tall * 0.6, x + 18 * (hash(k * 8) - 0.3), q - tall);
    pen.stroke();
  }
  pen.restore();
}
// Whoever is in the picture, from behind and then from before, one arm down and one arm up: four figures side by side.
function people(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k < 4; k += 1) {
    pen.save();
    pen.translate((k + 0.5) * (w / 4), h * 0.96);
    const s = h / 100;
    pen.scale(s, s);
    pen.fillStyle = '#20120E';
    // legs, long coat, scarf blown to one side
    pen.fillRect(-6, -24, 4.6, 24);
    pen.fillRect(1.6, -24, 4.6, 24);
    pen.fillStyle = k ? '#5A3420' : '#4A2A1A';
    pen.beginPath();
    pen.moveTo(-7, -66);
    pen.quadraticCurveTo(-13, -40, -13 - 2 * (k % 2), -12);
    pen.lineTo(13 + 3 * (k % 2), -14);
    pen.quadraticCurveTo(12, -44, 8, -66);
    pen.fill();
    if (k) { pen.fillStyle = '#E8D8B8'; pen.fillRect(-2.2, -64, 4.4, 26); }
    pen.strokeStyle = k ? '#5A3420' : '#4A2A1A';
    pen.lineWidth = 5.4;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(-8, -62);
    pen.lineTo(-12, -38);
    pen.moveTo(8, -62);
    if (k < 2) pen.lineTo(13, -38);
    else pen.lineTo(k === 2 ? 17 : 14, -84);
    pen.stroke();
    if (k >= 2) { pen.fillStyle = '#E2B088'; pen.beginPath(); pen.arc(k === 2 ? 17.5 : 14.2, -88, 3, 0, TAU); pen.fill(); }
    pen.fillStyle = k ? '#E2B088' : '#3A2014';
    pen.beginPath();
    pen.ellipse(0, -76, 7, 8.4, 0, 0, TAU);
    pen.fill();
    pen.fillStyle = '#3A2014';
    pen.beginPath();
    pen.ellipse(0, -80, 8, 5.4, 0, k ? Math.PI : 0, TAU);
    pen.fill();
    for (let q = 0; q < 6; q += 1) { pen.beginPath(); pen.arc(-7 + q * 2.8, -83 - 2 * hash(q), 2.6, 0, TAU); pen.fill(); }
    if (k) { pen.fillStyle = '#20120E'; pen.fillRect(-3.6, -77, 1.6, 1.6); pen.fillRect(2, -77, 1.6, 1.6); }
    pen.restore();
  }
}
// What lies under the paint: chalk lines on a brown ground.
function under(pen, w, h) {
  pen.fillStyle = '#3E3226';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(214,230,240,0.85)';
  pen.lineWidth = 3;
  for (let k = 1; k < 6; k += 1) { pen.globalAlpha = 0.25; pen.strokeRect(0, (k * h) / 6, w, 0.1); pen.strokeRect((k * w) / 5, 0, 0.1, h); }
  pen.globalAlpha = 1;
  // A duck, in one line.
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(w * 0.2, h * 0.52);
  pen.bezierCurveTo(w * 0.24, h * 0.8, w * 0.76, h * 0.82, w * 0.78, h * 0.56);
  pen.bezierCurveTo(w * 0.62, h * 0.5, w * 0.62, h * 0.46, w * 0.66, h * 0.38);
  pen.bezierCurveTo(w * 0.72, h * 0.24, w * 0.46, h * 0.2, w * 0.46, h * 0.36);
  pen.bezierCurveTo(w * 0.46, h * 0.52, w * 0.34, h * 0.52, w * 0.2, h * 0.52);
  pen.moveTo(w * 0.68, h * 0.34);
  pen.lineTo(w * 0.82, h * 0.37);
  pen.lineTo(w * 0.67, h * 0.4);
  pen.stroke();
  pen.beginPath();
  pen.arc(w * 0.58, h * 0.31, 5, 0, TAU);
  pen.stroke();
  words(pen, 'first thoughts', w * 0.5, h * 0.9, 34, { color: 'rgba(214,230,240,0.9)', style: 'italic 500' });
}

const carved = () => heightTex(512, 128, (pen, w, h) => {
  // Leaves running along, a bead row at the sight edge.
  for (let k = 0; k < 16; k += 1) {
    const x = (k + 0.5) * (w / 16);
    const g = pen.createRadialGradient(x, h * 0.42, 2, x, h * 0.42, 24);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.7, '#A8A8A8');
    g.addColorStop(1, 'rgba(60,60,60,0.9)');
    pen.fillStyle = g;
    pen.beginPath();
    pen.moveTo(x - 15, h * 0.72);
    pen.quadraticCurveTo(x - 18, h * 0.3, x, h * 0.1);
    pen.quadraticCurveTo(x + 18, h * 0.3, x + 15, h * 0.72);
    pen.fill();
    pen.strokeStyle = 'rgba(30,30,30,0.8)';
    pen.lineWidth = 2.5;
    pen.beginPath();
    pen.moveTo(x, h * 0.16);
    pen.lineTo(x, h * 0.7);
    pen.stroke();
  }
  for (let k = 0; k < 40; k += 1) {
    const x = (k + 0.5) * (w / 40);
    const g = pen.createRadialGradient(x, h * 0.87, 0, x, h * 0.87, 7);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#303030');
    pen.fillStyle = g;
    pen.fillRect(x - 6, h * 0.8, 12, 18);
  }
});

export default {
  id: 'art-curtain',
  name: 'A picture behind a curtain',
  room: 'art',
  place: { at: [1.5, 1.05, 14.7], turn: 0.24, upright: true },
  line: (f) => ['A small picture, curtained. Pull the cord', 'It is only paint. Touch it', 'It goes back a very long way', 'Something has blown out of it', 'Best to leave them to it'][f.state.step ?? 0],
  hold: { face: [0.06, 0, 0], size: 0.23 },
  parts: {
    cord: (f) => (f.state.open ? 'The cord. Let them have their privacy' : 'The cord'),
    picture: (f) => (f.state.step >= 2 ? 'Someone in it has seen you' : 'Oil on board. Or not on board'),
    leaf: 'A red leaf. It is quite cold',
  },
  sound: {
    curtain: (s, open) => { for (let k = 0; k < 7; k += 1) s.tick({ at: 0.05 + k * 0.075, loud: 0.12, pitch: 3400 + k * 160 }); s.noise({ band: open ? 1500 : 2300, to: open ? 2600 : 1100, for: 0.7, loud: 0.3, rise: 0.12 }); },
    deep: (s) => { s.noise({ band: 300, to: 900, q: 1.4, for: 3.4, loud: 0.5, rise: 1.2, fall: 'held' }); s.noise({ band: 1700, to: 700, q: 6, for: 3, loud: 0.12, rise: 1 }); s.ring(196, { for: 3, loud: 0.12, at: 0.3 }); s.ring(294, { for: 3, loud: 0.09, at: 0.7 }); s.ring(392, { for: 2.6, loud: 0.08, at: 1.2 }); },
    leaf: (s) => { s.noise({ band: 700, to: 2600, q: 1, for: 1.1, loud: 0.35, rise: 0.5 }); s.ring(1568, { for: 1.4, loud: 0.12, at: 0.9 }); },
    scan: (s) => { s.tone({ wave: 'sawtooth', pitch: 1900, warble: [38, 120], band: 2400, for: 0.9, loud: 0.12, fall: 'held' }); s.page({ at: 0.9, loud: 0.2 }); },
  },
  make(f) {
    const relief = carved();
    relief.wrapS = THREE.RepeatWrapping;
    const gilt = gold(f, { ink: '#E0A848', rough: 0.32, worn: 0.4, dirt: '#5A2014', height: relief, deep: 0.0016 });
    const plain = gold(f, { ink: '#D89E40', rough: 0.28, worn: 0.35, dirt: '#5A2014' });
    const g = group(f, [0, 0.118, 0]);
    // The four carved lengths, mitred: each a moulding swept along its side, its uv running along it.
    const profile = [[0, 0.004], [0.0035, 0.0065], [0.006, 0.006], [0.0085, 0.0095], [0.0135, 0.0125], [0.0185, 0.011], [0.022, 0.006], [0.023, 0], [0.023, -0.01], [0, -0.01]];
    const length = (long, turn, ox, oy) => {
      const position = [], uv = [], index = [];
      profile.forEach(([o, z], j) => { for (let i = 0; i <= 12; i += 1) { const u = i / 12; position.push((u - 0.5) * (long + 2 * o), o, z); uv.push(u * Math.round(long / 0.056) / 3, 1 - j / 7); } });
      for (let j = 0; j < profile.length - 1; j += 1) for (let i = 0; i < 12; i += 1) { const a = j * 13 + i; index.push(a, a + 1, a + 13, a + 1, a + 14, a + 13); }
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      b.setIndex(index);
      b.computeVertexNormals();
      return b.toNonIndexed().rotateZ(turn).translate(ox, oy, 0);
    };
    const sides = [[W, 0, 0, H / 2], [W, Math.PI, 0, -H / 2], [H, Math.PI / 2, -W / 2, 0], [H, -Math.PI / 2, W / 2, 0]].map((s) => length(...s));
    f.put(weld(sides), Object.assign(gilt, { side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], g);
    // Its crest: a shell between two scrolls; its corner bosses; its foot, and the strut behind.
    const shell = [];
    for (let k = -4; k <= 4; k += 1) shell.push([new THREE.SphereGeometry(1, 12, 8), [Math.sin(k * 0.3) * 0.0125, H / 2 + 0.028 + Math.cos(k * 0.3) * 0.0095, 0.006], [0, 0, -k * 0.3], [0.0026, 0.0118, 0.0036]]);
    for (const s of [-1, 1]) {
      shell.push([rope([[0.008, 0.024, 0.006], [0.02, 0.029, 0.007], [0.031, 0.026, 0.006], [0.0325, 0.0205, 0.006], [0.0275, 0.0195, 0.007], [0.0275, 0.0235, 0.008]].map(([x, y, z]) => [s * x, H / 2 + y, z]), (u) => 0.0032 * (1 - 0.5 * u), { segs: 26, sides: 10 })]);
      for (const t of [-1, 1]) for (let k = 0; k < 5; k += 1) shell.push([new THREE.SphereGeometry(1, 10, 7), [s * (W / 2 + 0.0145) + Math.cos((k * TAU) / 5) * 0.0062, t * (H / 2 + 0.0145) + Math.sin((k * TAU) / 5) * 0.0062, 0.0115], [0, 0, (k * TAU) / 5], [0.0062, 0.0036, 0.0036]]);
    }
    shell.push([slab(W + 0.06, 0.013, 0.03, { round: 0.004 }), [0, -H / 2 - 0.0295, 0.004]], [slab(W + 0.04, 0.008, 0.024, { round: 0.003 }), [0, -H / 2 - 0.0215, 0.003]]);
    f.put(weld(shell), plain, [0, 0, 0], [0, 0, 0], g);
    f.put(slab(0.03, 0.17, 0.004), f.finish({ ink: '#5A3A22', rough: 0.8, worn: 0.6 }), [0, -0.034, -0.032], [-0.26, 0, 0], g);
    f.put(slab(W + 0.02, H + 0.02, 0.003), f.finish({ ink: '#4A3220', rough: 0.9, worn: 0.7 }), [0, 0, -0.011], [0, 0, 0], g);
    f.put(slab(0.044, 0.0085, 0.0012, { round: 0.001 }), brass(f, { map: canvasTex(352, 68, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'HOME, IN WEATHER', w / 2, h / 2, 34, { width: w * 0.9, spread: 0.08, color: '#241408' }); }) }), [0, -H / 2 - 0.0295, 0.0196], [0, 0, 0], g);

    // The picture itself: its layers stand far behind the frame, and one looks past the near ones to the far.
    const deep = { value: 0 }, turnTo = { value: 0 }, wave = { value: 0 }, seen = { value: 0 }, blow = { value: 0 };
    const map = canvasTex(1024, 2048, layers);
    const picture = f.put(new THREE.PlaneGeometry(W, H, 1, 1), own(f, `
      vec3 way = normalize(vOwn - eyeOwn);
      vec3 c = vec3(0.0);
      float k = uDeep;
      vec2 at[4];
      for (int i = 0; i < 4; i++) {
        float d = i == 0 ? 0.9 : i == 1 ? 0.42 : i == 2 ? 0.13 : 0.03;
        d *= k;
        vec2 hit = vOwn.xy + way.xy * (d / max(0.15, -way.z));
        float grow = 1.0 + d * 1.35;
        vec2 u = hit / vec2(${W.toFixed(4)}, ${H.toFixed(4)}) / grow * 0.94 + 0.5;
        at[i] = u;
        if (i == 3) u.x += sin(uTime * 1.4 + u.x * 9.0) * 0.012 * k * u.y * (1.0 + 2.0 * uBlow);
        vec4 t = texture2D(uLayers, vec2(clamp(u.x, 0.003, 0.997), (3.0 - float(i) + clamp(u.y, 0.004, 0.996)) / 4.0));
        c = mix(c, t.rgb, i == 0 ? 1.0 : t.a);
        if (i == 0) c *= 1.0 + 0.08 * k * sin(uTime * 0.7 + u.x * 6.0);
        if (i == 2) {
          // Whoever stands by the tree.
          vec2 p = (at[2] - vec2(0.41, 0.17)) / vec2(0.17, 0.27);
          if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) {
            float n = uTurn < 0.5 ? 0.0 : uWave < 0.5 ? 1.0 : 2.0 + step(0.0, sin(uTime * 7.0));
            vec4 who = texture2D(uPeople, vec2((n + p.x) / 4.0, p.y));
            c = mix(c, who.rgb * (0.75 + 0.35 * k), who.a);
          }
        }
      }
      // Snow over it, thick and near, thin and far.
      for (int j = 0; j < 4; j++) {
        float far = 0.05 + float(j) * 0.13;
        vec2 hit = (vOwn.xy + way.xy * (far / max(0.15, -way.z))) * (92.0 - float(j) * 9.0);
        hit += vec2(uTime * (1.0 + 2.6 * uBlow) + sin(uTime + hit.y) * 0.3, uTime * (1.5 - 0.2 * float(j)));
        vec2 cell = floor(hit), q = fract(hit) - 0.5 - (vec2(h21(cell), h21(cell + 9.0)) - 0.5) * 0.6;
        c += vec3(1.0, 0.94, 0.86) * smoothstep(0.1, 0.02, length(q)) * step(0.72 - 0.25 * uBlow, h21(cell + 3.0)) * k * 0.75;
      }
      // Flat, it is canvas and varnish.
      vec2 u = vUvs;
      float weave = 0.93 + 0.07 * sin(u.x * 700.0) * sin(u.y * 940.0);
      c *= mix(weave, 1.12, k);
      vec3 low = texture2D(uUnder, u).rgb;
      c = mix(c, low * vec3(0.62, 0.9, 1.25), uSeen * smoothstep(0.02, -0.02, abs(u.y - 0.5) - uSeen * 0.6));
      float edge = min(min(u.x, 1.0 - u.x) * ${W.toFixed(4)}, min(u.y, 1.0 - u.y) * ${H.toFixed(4)});
      c *= mix(0.45, 1.0, smoothstep(0.0, 0.008, edge));
      vec3 r = reflect(way, vec3(0.0, 0.0, 1.0));
      c += (1.0 - k) * vec3(1.0, 0.86, 0.66) * 0.22 * smoothstep(0.25, 0.0, abs(r.x + 0.32)) * smoothstep(0.1, 0.5, r.y);
      out_.rgb = c * 1.15;`, { uniforms: { uLayers: { value: map }, uPeople: { value: canvasTex(512, 128, people) }, uUnder: { value: canvasTex(448, 600, under) }, uDeep: deep, uTurn: turnTo, uWave: wave, uSeen: seen, uBlow: blow } }), [0, 0, 0.0025], [0, 0, 0], g);
    f.part('picture', picture);

    // The rod, its rings, the two curtains, and the cord with its tassel.
    const rodY = H / 2 + 0.0075;
    const rod = brass(f, { rough: 0.2 });
    f.put(weld([[new THREE.CylinderGeometry(0.0013, 0.0013, W + 0.03, 14), [0, 0, 0], [0, 0, Math.PI / 2]], ...[-1, 1].map((s) => [new THREE.SphereGeometry(0.0034, 16, 12), [s * (W / 2 + 0.016), 0, 0]])]), rod, [0, rodY, 0.019], [0, 0, 0], g);
    const velvet = cloth(f, '#7A1420', { soft: 0.7, rough: 0.85, worn: 0.45, dirt: '#2A060A', height: heightTex(64, 64, (pen, w, h) => { for (let k = 0; k < 700; k += 1) { pen.fillStyle = hash(k) > 0.5 ? 'rgba(160,160,160,0.4)' : 'rgba(90,90,90,0.4)'; pen.fillRect(hash(k * 3) * w, hash(k * 7) * h, 1.5, 4); } }), deep: 0.0002 });
    const half = W / 2 + 0.006;
    const curtains = [-1, 1].map((s) => {
      const shape = (open, stir) => (u, v) => {
        const wide = lerp(half, 0.017, open);
        const fold = lerp(0.0022, 0.0052, open) * (0.55 + 0.45 * v);
        const x = s * (half + 0.002) - s * u * wide;
        const waist = open * Math.sin(clamp(v * 1.35) * Math.PI) * 0.006;
        return [x + s * waist * u, rodY - 0.002 - v * (H + 0.004), 0.019 + Math.sin(u * TAU * 5.5 + s) * fold + Math.sin(u * 11 + v * 5) * 0.0008 + stir * v * v * 0.012 * Math.sin(u * 5 + 1)];
      };
      const mesh = f.put(sheet(shape(0, 0), N, M), velvet, [0, 0, 0], [0, 0, 0], g);
      f.part('cord', mesh);
      return (open, stir) => bend(mesh.geometry, shape(open, stir), N, M);
    });
    const hem = gold(f, { rough: 0.5 });
    const cordTop = [W / 2 + 0.0125, rodY + 0.002, 0.021];
    const cord = group(f, cordTop, [0, 0, 0], g);
    f.put(weld([[rope([[0, 0, 0], [0.0008, -0.03, 0.003], [0, -0.066, 0.002]], 0.0009, { segs: 20, sides: 8 })], [turned([[0, 0.006], [0.0024, 0.005], [0.0034, 0.0015], [0.0022, -0.001], [0.0036, -0.004], [0.0046, -0.016], [0.0042, -0.0165], [0, -0.012]], { sides: 30, wave: (a, i) => (i > 4 ? 1 + 0.12 * Math.sin(a * 11) : 1) }), [0, -0.071, 0.002]]]), hem, [0, 0, 0], [0, 0, 0], cord);
    f.part('cord', cord, 0.006);

    // The leaf, red, that comes out of it.
    const leaf = group(f, [0, 0, 0], [0, 0, 0], g);
    const blade = (u, v) => { const x = (u - 0.5) * 2, w = 0.0062 * Math.sin(Math.PI * clamp(v * 0.97 + 0.02) ** 0.7) * (1 + 0.16 * Math.abs(Math.sin(v * 26))); return [x * w, (v - 0.5) * 0.021, 0.0022 * x * x + 0.0016 * Math.sin(v * 3)]; };
    f.put(weld([[sheet(blade, 8, 22)], [rope([[0, -0.0105, 0], [0.0006, -0.0135, 0.0008], [0.0022, -0.0165, 0.0012]], 0.00035, { segs: 8, sides: 6 })]]), cloth(f, '#C8341C', { rough: 0.5, coat: 0.3, soft: 0.8 }), [0, 0, 0], [0, 0, 0], leaf);
    leaf.visible = false;
    f.part('leaf', leaf, 0.004);
    Object.assign(f.state, { step: 0, open: false });
    f.own = { deep, turnTo, wave, seen, blow, curtains, cord, leaf };
  },
  work(f, part) {
    const { state, own: o } = f;
    if (part === 'cord' || (!state.open && part !== 'leaf')) {
      state.open = !state.open;
      const from = state.now ?? 0, to = state.open ? 1 : 0;
      f.say('curtain', state.open);
      f.run('cord', 0.5, (p) => { o.cord.scale.y = 1 + 0.16 * Math.sin(p * Math.PI); });
      f.run('curtain', 1.05, (p) => { state.now = lerp(from, to, p); o.curtains.forEach((c) => c(state.now, Math.sin(p * Math.PI) * (state.open ? 1 : -1))); });
      if (state.open) state.step = Math.max(1, state.step === 4 ? 1 : state.step);
      else { state.step = 0; f.run('deep', 0.8, (p) => { o.deep.value = Math.min(o.deep.value, 1 - p); }); o.turnTo.value = o.wave.value = 0; o.leaf.visible = false; }
      return;
    }
    if (part === 'leaf' && o.leaf.visible) {
      // Back it goes, and they catch it.
      f.say('leaf');
      const at = o.leaf.position.clone();
      f.run('leaf', 1.2, (p) => { o.leaf.position.lerpVectors(at, new THREE.Vector3(0, -0.02, 0.004), p).add(new THREE.Vector3(Math.sin(p * 9) * 0.008, Math.sin(p * Math.PI) * 0.03, Math.sin(p * Math.PI) * 0.05)); o.leaf.rotation.set(p * 5, p * 7, p * 4); o.leaf.scale.setScalar(1 - 0.75 * p * p); }, { then: () => { o.leaf.visible = false; o.leaf.scale.setScalar(1); state.step = 4; } });
      return;
    }
    if (state.step <= 1) {
      state.step = 2;
      f.say('deep');
      f.run('deep', 2.2, (p) => { o.deep.value = p; });
      f.after(2.6, () => { o.turnTo.value = 1; });
      f.after(3.5, () => { o.wave.value = 1; });
      f.after(6.2, () => { o.wave.value = 0; });
      return;
    }
    if (o.leaf.visible) return;
    state.step = 3;
    f.say('leaf');
    o.turnTo.value = o.wave.value = 1;
    f.after(2.4, () => { o.wave.value = 0; });
    f.run('gust', 1.6, (p) => { o.blow.value = Math.sin(p * Math.PI); });
    o.leaf.visible = true;
    const to = new THREE.Vector3(-0.031, -H / 2 - 0.018, 0.0165);
    f.run('leaf', 2.1, (p) => {
      const out = Math.sin(p * Math.PI);
      o.leaf.position.set(lerp(-0.01, to.x, p) + Math.sin(p * 10) * 0.018 * (1 - p), lerp(0.0, to.y, p * p) + out * 0.035, lerp(0.004, to.z, p) + out * 0.055);
      o.leaf.rotation.set(lerp(5.2, -Math.PI / 2 + 0.25, p), lerp(6.5, 0, p), lerp(4, 0.9, p));
      o.leaf.scale.setScalar(lerp(0.25, 1, clamp(p * 2.5)));
    });
  },
  sonic(f, part) {
    if (!f.state.open) return f.spec.work(f, part);
    f.say('scan');
    f.run('seen', 1, (p) => { f.own.seen.value = p; }, { then: () => f.after(2.6, () => f.run('seen', 0.9, (p) => { f.own.seen.value = 1 - p; })) });
    return null;
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.26, y - s * 0.36, s * 0.52, s * 0.7);
    h.box(x - s * 0.19, y - s * 0.29, s * 0.38, s * 0.56);
    for (let k = 0; k < 4; k += 1) { h.curve([[x - s * (0.17 - k * 0.03), y - s * 0.27], [x - s * (0.15 - k * 0.025), y], [x - s * (0.18 - k * 0.03), y + s * 0.26]], 1); h.curve([[x + s * (0.17 - k * 0.03), y - s * 0.27], [x + s * (0.15 - k * 0.025), y], [x + s * (0.18 - k * 0.03), y + s * 0.26]], 1); }
    h.curve([[x - s * 0.04, y + s * 0.2], [x - s * 0.03, y - s * 0.02], [x + s * 0.02, y - s * 0.02], [x + s * 0.03, y + s * 0.2]]);
    h.dot(x, y - s * 0.07, s * 0.03);
  },
};
