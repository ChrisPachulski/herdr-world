// A Christmas ball on the corridor floor: red mirror glass, frost painted on it by hand, a crimped gilt
// cap. It is not a decoration. Left alone it now and then opens its eye a crack to see who is there.
// First click: it rises, hums, opens the eye, looks the owner up and down and goes once round.
// Second: a gold one and a green one come out of nothing and the three go round each other, faster.
// Third: they line up, sing a carol of their own on glass, burst one, two, three into glitter that falls
// as snow, and the red one comes rolling back from the wall, whole. In December it is already warm.
import { THREE, canvasTex, mat, metals, lit, put, group, shade, halo, motes, join, clockwork, sounds, clamp, mix, ease, bump, out, back, hash, disc, TAU, LOW } from './craft.js';

const R = 0.04;
const HIGH = 0.3;
// The way it rolls in from the wall, the axle it rolls on, and how it lies when still: its cap up and
// to the left, its shut eye toward whoever comes.
const WAY = new THREE.Vector3(0.6, 0, 0.8);
const AXLE = new THREE.Vector3(0.8, 0, -0.6);
const LIES = (() => {
  const cap = new THREE.Vector3(-0.62, 0.64, 0.46).normalize();
  const eye = new THREE.Vector3(0.42, 0.42, 0.8).addScaledVector(cap, -cap.dot(new THREE.Vector3(0.42, 0.42, 0.8))).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(cap, eye), cap, eye));
})();
// The carol: semitones, how long each is held in beats, and who sings it (0 red, 1 gold, 2 green, 3 all).
const CAROL = [[0, 1, 1], [4, 1, 2], [7, 1, 0], [9, 1.5, 1], [7, 0.5, 2], [5, 1, 0], [4, 1, 1], [2, 1, 2], [7, 1, 0], [12, 2, 3]];
const BEAT = 0.36;

// The frost: six flakes round its waist, ferns between, beads and points toward the poles.
function drawFrost(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = pen.fillStyle = '#FFFFFF';
  pen.lineCap = 'round';
  const line = (x, y, a, b) => { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(a, b); pen.stroke(); };
  const flake = (x, y, r) => {
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU + Math.PI / 6;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      pen.lineWidth = r * 0.07;
      line(x, y, x + c * r, y + s * r);
      disc(pen, x + c * r, y + s * r, r * 0.065);
      for (const [d, l] of [[0.35, 0.2], [0.56, 0.27], [0.77, 0.17]]) for (const side of [-1, 1]) {
        pen.lineWidth = r * 0.05;
        line(x + c * r * d, y + s * r * d, x + c * r * d + Math.cos(a + side * 0.95) * r * l, y + s * r * d + Math.sin(a + side * 0.95) * r * l);
      }
    }
  };
  for (let k = 0; k < 6; k += 1) {
    const x = ((k / 6 + 0.25) % 1) * w;
    for (const dx of [0, w]) flake(x + dx, h * 0.5, h * 0.125);
    const m = ((k / 6 + 0.25 + 1 / 12) % 1) * w;
    flake(m, h * 0.42, h * 0.045);
    flake(m, h * 0.58, h * 0.045);
  }
  for (const y of [0.33, 0.67]) {
    pen.lineWidth = 2.4;
    pen.beginPath();
    for (let x = 0; x <= w; x += 4) pen.lineTo(x, h * y + Math.sin((x / w) * TAU * 12) * h * 0.014);
    pen.stroke();
    for (let k = 0; k < 24; k += 1) disc(pen, ((k + 0.5) / 24) * w, h * (y + (y < 0.5 ? -0.035 : 0.035)), 3.2);
  }
  // Long icicles toward the poles, each a little different, as a brush leaves them.
  for (let k = 0; k < 24; k += 1) for (const s of [-1, 1]) {
    const x = (k / 24) * w;
    const from = 0.5 + s * 0.22;
    pen.beginPath();
    pen.moveTo(x - 7, h * from);
    pen.lineTo(x + 7, h * from);
    pen.lineTo(x, h * (from + s * (k % 2 ? 0.07 : 0.13) * (0.85 + 0.3 * hash(k * s + 3))));
    pen.fill();
  }
  for (let k = 0; k < 260; k += 1) { pen.fillStyle = 'rgba(255,255,255,' + 0.55 * hash(k * 9.1) + ')'; disc(pen, hash(k) * w, h * (0.34 + 0.32 * hash(k * 3.7)), 0.7 + 1.1 * hash(k * 5.3)); }
}
// What looks out: a dark well with rings of red light and a bright middle.
function drawEye(pen, w) {
  const c = w / 2;
  pen.fillStyle = '#0A0203';
  pen.fillRect(0, 0, w, w);
  const g = pen.createRadialGradient(c, c, 0, c, c, w * 0.27);
  for (const [t, ink] of [[0, '#FFF0C8'], [0.14, '#FFD27A'], [0.26, '#FF5A28'], [0.6, '#C8140C'], [0.86, '#5A0606'], [1, '#0A0203']]) g.addColorStop(t, ink);
  pen.fillStyle = g;
  disc(pen, c, c, w * 0.27);
  pen.strokeStyle = 'rgba(20,0,0,0.6)';
  pen.lineWidth = 2;
  for (let k = 0; k < 28; k += 1) { const a = (k / 28) * TAU; pen.beginPath(); pen.moveTo(c + Math.cos(a) * w * 0.12, c + Math.sin(a) * w * 0.12); pen.lineTo(c + Math.cos(a + 0.2) * w * 0.25, c + Math.sin(a + 0.2) * w * 0.25); pen.stroke(); }
  pen.strokeStyle = '#FF6A3A';
  for (const [r, l] of [[0.115, 3], [0.27, 4], [0.33, 1.5]]) { pen.lineWidth = l; pen.beginPath(); pen.arc(c, c, r * w, 0, TAU); pen.stroke(); }
}

// Mirror glass where it is bare, dull white where the frost is.
function mirror(color, frost) {
  const m = mat(color, { rough: 0.07, metal: 1, shine: 1.55 });
  m.map = frost;
  m.emissive.set(color);
  m.emissiveIntensity = 0.1;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'float frost = texture2D( map, vMapUv ).r;\n diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.91, 0.97 ), frost );')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.8, frost );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix( metalnessFactor, 0.0, frost );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = mix( totalEmissiveRadiance, vec3( ' + (LOW ? '0.3, 0.32, 0.36' : '0.05, 0.055, 0.065') + ' ), frost );');
  };
  m.customProgramCacheKey = () => 'find-bauble';
  return m;
}

// The lids: a slit across its front that opens to an almond, with a lip of its own metal above and below.
const [ACROSS, DOWN, WIDE] = [28, 6, 0.66];
function lids(parent, eyeMap, lipMetal) {
  const grid = (rows) => {
    const g = new THREE.PlaneGeometry(1, 1, ACROSS, rows);
    for (const a of Object.values(g.attributes)) a.setUsage(THREE.DynamicDrawUsage);
    return g;
  };
  const well = put(parent, grid(DOWN), lit('#FFFFFF', 1.25, { map: eyeMap }));
  const lips = [1, -1].map((s) => ({ s, mesh: put(parent, grid(3), lipMetal) }));
  const at = (a, k, i, lon, lat, r) => a.setXYZ(i, Math.sin(lon) * Math.cos(lat) * r, Math.sin(lat) * r, Math.cos(lon) * Math.cos(lat) * r);
  let was = -1;
  let began = false;
  const all = [well, ...lips.map((l) => l.mesh)];
  for (const m of all) { m.frustumCulled = false; m.raycast = () => {}; }
  return (open, gx, gy) => {
    for (const m of all) m.visible = open > 0.015;
    const now = open + gx * 7.1 + gy * 13.7;
    if (began && (open <= 0.015 || Math.abs(now - was) < 0.0008)) return;
    began = true;
    was = now;
    const half = (u) => (0.025 + 0.5 * open) * (1 - u * u) ** 0.8;
    const [p, uv] = [well.geometry.attributes.position, well.geometry.attributes.uv];
    for (let j = 0, i = 0; j <= DOWN; j += 1) for (let k = 0; k <= ACROSS; k += 1, i += 1) {
      const u = (k / ACROSS) * 2 - 1;
      const [lon, lat] = [u * (WIDE + 0.05), (1 - (j / DOWN) * 2) * half(u)];
      at(p, k, i, lon, lat, R * 1.006);
      uv.setXY(i, 0.5 + (lon - gx) / 1.5, 0.5 + (lat - gy) / 1.5);
    }
    p.needsUpdate = uv.needsUpdate = true;
    for (const { s, mesh } of lips) {
      const q = mesh.geometry.attributes.position;
      for (let j = 0, i = 0; j <= 3; j += 1) for (let k = 0; k <= ACROSS; k += 1, i += 1) {
        const u = (k / ACROSS) * 2 - 1;
        const row = s > 0 ? j : 3 - j;                       // from the outside in, facing out on both
        const [d, r] = [[0.1, 0.997], [0.07, 1.022], [0.02, 1.028], [-0.012, 1.004]][row];
        at(q, k, i, u * (WIDE + 0.05), s * (half(u) + d * (0.35 + 0.65 * (1 - u * u))), R * r);
      }
      q.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  };
}

// The crimped cap with its wire ring, all one piece of gilt.
function capGeometry() {
  const skirt = new THREE.CylinderGeometry(0.0082, 0.0092, 0.0075, 64, 3, true);
  const p = skirt.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const low = clamp(0.5 - y / 0.0075);
    const k = 1 + 0.075 * Math.cos(Math.atan2(z, x) * 16) * (0.35 + 0.65 * low);
    p.setXYZ(i, x * k, y, z * k);
  }
  skirt.computeVertexNormals();
  const top = new THREE.LatheGeometry([[0, 0.0012], [0.0045, 0.0011], [0.0074, 0.0006], [0.0084, -0.0003]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 40);
  return join([
    skirt.translate(0, R + 0.0022, 0),
    top.translate(0, R + 0.0061, 0),
    new THREE.TorusGeometry(0.0085, 0.00045, 6, 36).rotateX(Math.PI / 2).translate(0, R + 0.0058, 0),
    new THREE.TorusGeometry(0.0021, 0.0006, 6, 12, Math.PI).translate(0, R + 0.007, 0),
    new THREE.TorusGeometry(0.0056, 0.00055, 6, 32).rotateY(1.2).rotateX(0.18).translate(0, R + 0.0138, 0),
  ]);
}

export default {
  id: 'bauble',
  area: 'corridor',
  place: 'alone on the floor of the east corridor',
  line: 'Nobody hung this here. Nobody dropped it',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const frost = canvasTex(1024, 512, drawFrost);
    const eyeMap = canvasTex(256, 256, drawEye);
    const ballShape = new THREE.SphereGeometry(R, 48, 28);
    const cap = capGeometry();
    const inks = [['#C20D18', '#FF3A22', '#FF8A70'], ['#C9780F', '#FF9A28', '#FFD27A'], ['#0E7A3C', '#48E07A', '#9CF0B4']];
    const balls = inks.map(([color, glow, dust], k) => {
      const under = shade(g, 0.034, 0.034, k ? 0 : 0.8);
      const it = group(g, [0, R, 0]);
      const skin = mirror(color, frost);
      put(it, ballShape, skin);
      put(it, cap, metals.gold());
      const eye = lids(it, eyeMap, mat(color, { rough: 0.2, metal: 0.9, shine: 1.3 }));
      const warm = halo(g, glow, 0.01, [0, R, 0], 0);
      eye(0, 0, 0);
      it.quaternion.copy(LIES);
      if (k) { it.scale.setScalar(0.001); it.visible = false; }
      return { k, it, skin, eye, warm, under, glitter: motes(g, 190, dust, { additive: true }), x: 0, y: 0, z: 0, up: 0, open: 0, show: k ? 0 : 1, roll: 0, hop: 0, glow: 0, flash: 0, burst: -1, gx: 0, gy: 0, from: [0, 0, 0] };
    });
    const [red, gold, green] = balls;
    const S = { n: 0, awake: false, trio: false, idle: 0, sway: 0 };
    const q = new THREE.Quaternion();
    const spin = new THREE.Quaternion();
    const face = new THREE.Matrix4();
    const here = new THREE.Vector3();
    const [UP] = [new THREE.Vector3(0, 1, 0)];
    const side = new THREE.Vector3(1, 0, 0);
    // A glide from wherever it is to a place, over s seconds.
    const glide = (b, x, y, z, s, wait = 0, how = ease) => {
      let from = null;
      play.go(s, (p) => { from ??= [b.x, b.y, b.z, b.up]; const e = how(p); b.x = mix(from[0], x, e); b.y = mix(from[1], y, e); b.z = mix(from[2], z, e); b.up = mix(from[3], y > 0.01 ? 1 : 0, clamp(e)); }, wait);
    };
    const lid = (b, to, s, wait = 0) => { let from = null; play.go(s, (p) => { from ??= b.open; b.open = mix(from, to, to > from ? back(p) : ease(p)); }, wait); };
    const rise = () => {
      // It gathers itself first, a small shudder on the floor.
      play.go(0.4, (p) => { S.sway = Math.sin(p * 26) * 0.12 * bump(p); });
      sounds.ratchet(5, 0.07, { level: 0.012, f: 5200 });
      glide(red, 0, HIGH, 0, 1.3, 0.35, back);
      sounds.tone(82, { at: 0.35, to: 164, len: 1.9, level: 0.07, wave: 'triangle', attack: 0.3, vib: [7, 3] });
      sounds.tone(247, { at: 0.35, to: 494, len: 1.7, level: 0.018, attack: 0.4, vib: [7, 6] });
      S.awake = true;
    };
    const settle = () => {
      for (const b of [gold, green]) if (b.show > 0) { lid(b, 0, 0.3); play.go(0.8, (p) => { b.show = 1 - ease(p); }, 0.2); }
      lid(red, 0, 0.5, 0.2);
      glide(red, 0, 0, 0, 1.5, 0.6);
      sounds.tone(164, { at: 0.5, to: 70, len: 1.6, level: 0.05, wave: 'triangle', attack: 0.1 });
      sounds.struck(2100, { at: 2.05, of: 'glass', len: 0.35, level: 0.03 });
      S.awake = S.trio = false;
    };
    const conjure = (wait = 0, apart = 0) => {
      [gold, green].forEach((b, k) => {
        const at = wait + k * 0.45;
        play.at(at, () => { b.x = side.x * apart * (k ? 1 : -1); b.z = side.z * apart * (k ? 1 : -1); b.y = HIGH; b.up = 1; b.open = 0; });
        play.go(0.9, (p) => { b.show = back(p); b.glow = 1.6 * bump(p); }, at);
        sounds.struck([1318, 1568][k], { at, of: 'glass', len: 1.1, level: 0.05 });
        sounds.air(5200, { at, to: 9000, len: 0.5, level: 0.012, attack: 0.2 });
        lid(b, 1, 0.45, at + 0.8);
      });
      S.trio = true;
    };
    // Where each of the three is, going round one another; a is how far round, r how wide.
    const wheel = (a, r, lean) => balls.forEach((b, k) => {
      const w = a + (k / 3) * TAU;
      b.x = Math.sin(w) * r;
      b.z = Math.cos(w) * r;
      b.y = HIGH + Math.sin(w + 0.7) * r * lean;
    });
    const burst = (b, wait) => {
      play.go(0.2, (p) => { b.swell = 0.14 * ease(p); b.glow = 2.2 * p; }, wait - 0.2);
      play.at(wait, () => { b.burst = 0; b.from = [b.x, b.y + R, b.z]; b.show = 0; b.swell = 0; b.open = 0; b.glow = 0; });
      const f = [1760, 1318, 1046][b.k];
      sounds.air(3400, { at: wait, to: 9000, len: 0.22, level: 0.06 });
      for (let k = 0; k < 7; k += 1) sounds.struck(f * (1.5 + 1.6 * hash(k + b.k * 9)), { at: wait + k * 0.05 + 0.1 * hash(k), of: 'glass', len: 0.4, level: 0.017 });
    };

    return {
      group: g,
      line: () => (S.n % 3 === 1 ? 'It has seen you. It is calling its friends' : S.n % 3 === 2 ? 'Three of them. They seem to be rehearsing' : S.n ? 'Good as new. That is what worries one' : 'Nobody hung this here. Nobody dropped it'),
      click(part, ctx) {
        if (play.busy) return;
        const n = S.n % 3;
        S.n += 1;
        S.idle = 0;
        if (n === 0) {
          rise();
          lid(red, 1, 0.5, 1.75);
          sounds.air(900, { at: 1.75, to: 2600, len: 0.3, level: 0.03 });
          sounds.click(2.05, 0.03, 2400);
          sounds.tone(660, { at: 2.1, to: 990, len: 0.35, level: 0.03, vib: [18, 20] });
          // Looks the owner up, and down, and blinks.
          play.go(1.5, (p) => { red.gy = Math.sin(p * TAU) * 0.2 * bump(p); red.gx = Math.sin(p * TAU * 1.5) * 0.12 * bump(p); }, 2.2);
          lid(red, 0.05, 0.1, 3.5);
          lid(red, 1, 0.22, 3.62);
          sounds.click(3.5, 0.02, 2000);
          // Once round, leaning into it.
          const turn = Math.floor(S.n / 3) % 2 ? -1 : 1;
          play.go(3.4, (p) => {
            const r = 0.4 * ease(clamp(p / 0.24)) * (1 - ease(clamp((p - 0.76) / 0.24)));
            const a = turn * TAU * (0.08 * p + 0.92 * ease(p));
            red.x = Math.sin(a) * r;
            red.z = Math.cos(a) * r;
            red.y = HIGH + 0.06 * bump(p) * Math.sin(p * 9);
            S.sway = -turn * 0.4 * bump(p);
          }, 4);
          sounds.tone(150, { at: 4, to: 236, len: 1.8, level: 0.06, wave: 'triangle', attack: 0.5, vib: [9, 5] });
          sounds.tone(236, { at: 5.6, to: 150, len: 1.8, level: 0.05, wave: 'triangle', attack: 0.3, vib: [9, 5] });
        }
        if (n === 1) {
          const from = S.awake ? 0 : 1.5;
          if (from) rise();
          lid(red, 1, 0.4, from);
          conjure(from + 0.4);
          play.go(7.2, (p) => {
            wheel(TAU * (0.4 * p + 6.6 * ease(p) ** 1.3), 0.105 * ease(clamp(p / 0.1)) + 0.05 * bump(p), 0.45 * bump(p));
            for (const b of balls) b.glow = 1.1 * bump(p) ** 2;
          }, from + 0.3);
          sounds.tone(73, { at: from + 0.5, to: 292, len: 4.6, level: 0.075, wave: 'triangle', attack: 1.2, vib: [6, 4] });
          sounds.tone(110, { at: from + 0.9, to: 441, len: 4.2, level: 0.04, wave: 'triangle', attack: 1.2, vib: [8, 6] });
          sounds.tone(292, { at: from + 4.8, to: 110, len: 2.4, level: 0.05, wave: 'triangle', attack: 0.3 });
          for (let k = 0, at = 1.4, gap = 0.5; k < 16; k += 1, at += gap, gap *= 0.86) sounds.air(700 + k * 60, { at: from + at, to: 380, len: 0.16, level: 0.02 });
        }
        if (n === 2) {
          const from = S.trio ? 0 : 2.9;
          // In a row before the owner, the red one in the middle.
          side.set(ctx.eye.z, 0, -ctx.eye.x);
          if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
          side.normalize();
          if (from) { rise(); lid(red, 1, 0.4, 1.4); conjure(1.4, 0.115); }
          [[red, 0], [gold, -0.115], [green, 0.115]].forEach(([b, d]) => glide(b, side.x * d, HIGH, side.z * d, 0.9, from));
          // The conductor's two taps.
          sounds.struck(2637, { at: from + 0.9, of: 'glass', len: 0.12, level: 0.04 });
          sounds.struck(2637, { at: from + 1.1, of: 'glass', len: 0.12, level: 0.04 });
          let at = from + 1.45;
          for (const [s, held, who] of CAROL) {
            const len = held * BEAT;
            balls.forEach((b) => {
              if (who !== 3 && who !== b.k) return;
              play.go(len * 0.96, (p) => { b.hop = 0.03 * bump(p); b.open = 0.45 + 0.6 * bump(p); b.glow = bump(p); }, at);
              const f = 784 * 2 ** ((s - (who === 3 ? [0, 5, 8][b.k] : 0)) / 12);
              sounds.struck(f, { at, of: 'glass', len: 0.7 + held * 0.5, level: who === 3 ? 0.04 : 0.055 });
              sounds.tone(f, { at, len: len * 1.2, level: 0.012, attack: 0.06, vib: [5.5, 6] });
            });
            at += len;
          }
          burst(gold, at + 0.45);
          burst(green, at + 0.95);
          // The red one looks to one side, then the other. Oh.
          play.go(1.0, (p) => { red.gx = Math.sin(p * TAU) * 0.34; }, at + 1.0);
          burst(red, at + 2.2);
          at += 4.3;
          play.at(at, () => { red.x = red.y = red.z = red.up = 0; S.awake = S.trio = false; S.sway = 0; });
          play.go(2.5, (p) => {
            red.show = 1;
            const far = 0.62 * (1 - out(p)) - 0.035 * bump((p - 0.45) / 0.55) * (p > 0.45 ? 1 : 0);
            red.x = -WAY.x * far;
            red.z = -WAY.z * far;
            red.roll = -far / R;
          }, at);
          sounds.air(420, { at, to: 240, len: 1.9, level: 0.05, q: 2 });
          for (let k = 0; k < 7; k += 1) sounds.struck(1900 + 60 * (k % 2), { at: at + 0.09 + k * k * 0.035, of: 'glass', len: 0.12, level: 0.014 });
          sounds.struck(1568, { at: at + 2.4, of: 'glass', len: 0.7, level: 0.03 });
        }
      },
      frame(t, dt, ctx) {
        const step = Math.min(dt, 0.1);
        play.tick(t);
        if (S.awake && !play.busy) {
          S.idle += step;
          S.sway *= Math.exp(-step * 4);
          // Nobody plays: the others go out, and it lies down again as if nothing had happened.
          if (S.idle > 16) { S.idle = 0; settle(); } else if (S.trio) wheel(TAU * 7 + S.idle * 0.5 * ease(clamp(S.idle / 1.5)), 0.105, 0);
        }
        const warmth = (new Date().getMonth() === 11 ? 0.4 : 0.04) * (0.88 + 0.12 * Math.sin(t * 1.3));
        // At rest the eye opens a crack now and then, and shuts at once: oftener when
        // someone is waiting for the owner.
        const beat = (t % (ctx.waiting ? 5 : 11)) / 0.9;        const peek = !S.awake && !play.busy && beat < 1 ? 0.2 * bump(beat) : 0;
        for (const b of balls) {
          const { it } = b;
          const show = Math.max(0, b.show);
          it.visible = show > 0.01;
          const float = b.up * Math.sin(t * 1.9 + b.k * 2.1) * 0.006;
          here.set(b.x, R + b.y + float + b.hop, b.z);
          it.position.copy(here);
          it.scale.setScalar(Math.max(0.001, show * (1 + (b.swell ?? 0))));
          face.lookAt(ctx.eye, here, UP);
          q.setFromRotationMatrix(face);
          it.quaternion.copy(LIES).premultiply(spin.setFromAxisAngle(AXLE, b.roll)).slerp(q, clamp(b.up));
          it.rotateZ(S.sway * (b.k ? 0 : 1) + b.up * Math.sin(t * 1.2 + b.k) * 0.06);
          // Rolling, it rides up a little each time the ring of its cap comes under it.
          if (b.up < 0.01) it.position.y += 0.0024 * clamp((-here.set(0, 1, 0).applyQuaternion(it.quaternion).y - 0.45) / 0.19);
          here.copy(it.position);
          // It does not care for a sonic: the eye narrows at the buzz.
          b.eye(clamp(Math.max(b.open * (1 - 0.65 * clamp(ctx.buzz ?? 0)), b.k ? 0 : peek), 0, 1.1), b.gx, b.gy);
          b.skin.emissiveIntensity = (0.08 + warmth * 0.5 + b.glow * 0.7) * (b.k === 1 ? 0.45 : 1);
          b.warm.position.copy(here);
          b.flash = b.burst < 0 ? 0 : Math.exp(-b.burst * 7);
          if (b.flash > 0.02) b.warm.position.set(...b.from);
          b.warm.scale.setScalar(0.3 * Math.max(0.01, show) + 0.5 * b.flash);
          b.warm.material.opacity = show * clamp(warmth * 0.45 + b.open * 0.14 * b.up + b.glow * 0.35, 0, 0.9) + b.flash;
          b.under.position.set(b.x, 0.0012, b.z);
          b.under.material.opacity = 0.8 * show * mix(1, 0.3, clamp(b.y / HIGH));
          b.under.scale.setScalar(1 + b.y * 2.5);
          // Its glitter: out in a puff, held by the air, down like snow, and gone.
          if (b.burst < 0) continue;
          b.burst += step;
          const s = b.burst;
          for (let k = 0; k < b.glitter.n; k += 1) {
            const h = (n) => hash(k * 3.17 + n * 11.3 + b.k * 47);
            const [a, v] = [h(1) * TAU, h(2) * 2 - 1];
            const puff = (0.07 + 0.13 * h(3)) * (1 - Math.exp(-s * 4.5));
            const flat = Math.sqrt(1 - v * v);
            const y = Math.max(0.004, b.from[1] + v * puff + 0.03 * bump(s / 0.8) - (0.055 + 0.06 * h(4)) * Math.max(0, s - 0.25) * 1.3);
            const sway = y > 0.005 ? 0.012 * Math.sin(s * (1.5 + 2 * h(5)) + h(6) * TAU) * clamp(s) : 0;
            const wink = 0.45 + 0.55 * Math.abs(Math.sin(s * (4 + 7 * h(7)) + h(8) * 9));
            const size = (0.005 + 0.009 * h(9) ** 2) * (1 + 1.2 * Math.exp(-s * 5));
            b.glitter.set(k, b.from[0] + Math.cos(a) * flat * puff + sway, y, b.from[2] + Math.sin(a) * flat * puff + sway * 0.6, size, s > 6 ? 0 : wink * clamp((6 - s) / 1.6));
          }
          b.glitter.done();
          if (s > 6) b.burst = -1;
        }
      },
    };
  },
};
