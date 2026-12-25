// A fresh stick of celery with its pin still through it, dropped by the cream cricket coat it was worn on.
// Click one: it turns purple from the leaves down, as it would with a certain gas about, thinks again and
// goes green. Click two: somebody unseen takes a crisp bite, chews, and nibbles its leaves down to the
// last one. Click three: it grows back with a crackle, the stalk first and then leaf by leaf.
import { THREE, canvasTex, mat, metals, glass, put, group, shade, motes, LOW, clockwork, spring, sounds, sheet, bar, join, clamp, mix, ease, back, bump, hash, TAU } from './craft.js';

const LONG = 0.17;
const BUTT = -LONG / 2;
const NECK = 0.022;                                   // where the stalk parts into its leaf stems
const RIBS = 9;
const step = (v) => ease(clamp(v));

// How the stalk is cut across: a thick crescent, ribbed on its round back, smooth in its hollow. s goes
// from one edge to the other, -1 to 1, along the back, or along the hollow when `inner`. k is its size there.
function section(s, inner, k) {
  const a = s * 1.36;
  const [w, h] = [0.0132 * k, 0.0128 * k];
  const [z, y] = [Math.sin(a) / Math.sin(1.36), (Math.cos(a) - Math.cos(1.36)) / (1 - Math.cos(1.36))];
  if (inner) return [z * (w - 0.0021 * k), Math.max(0.0004, y * h - 0.0044 * k * (1 - 0.72 * s * s))];
  const rib = 0.0011 * k * (Math.abs(Math.cos(s * RIBS * Math.PI / 2)) ** 0.8 - 0.5) * (1 - s ** 8);
  return [z * (w + rib * Math.abs(z)), Math.max(0.0002, y * h + rib)];
}
const bend = (x) => [0.0022 * step((x + 0.02) / 0.07), 0.0035 * Math.cos(x * 16)];
const girth = (x) => mix(0.98, 0.64, step((x - BUTT) / (NECK - BUTT))) * (1 + 0.07 * Math.exp(-(((x - BUTT) / 0.012) ** 2)));

// One leaflet: a wedge that opens into three toothed lobes, folded along its middle and ruffled.
function leaflet(long, seed) {
  return sheet(26, 3, (u, v) => {
    const a = (u * 2 - 1) * 1.08;
    const lobe = 0.5 + 0.5 * Math.cos((a * TAU) / 0.74);
    const tooth = Math.abs(((u * 13 + 0.5) % 1) * 2 - 1);
    const r = long * v * (0.6 + 0.32 * lobe * (1 - 0.22 * Math.abs(a)) + 0.09 * tooth) * (1 - 0.12 * a * a);
    const y = r * 0.3 * Math.abs(Math.sin(a)) + v * v * long * (0.09 * Math.sin(a * 6 + seed) - 0.2 * v);
    return [r * Math.cos(a), y, -r * Math.sin(a)];
  }, (u, v) => { const a = (u * 2 - 1) * 1.08; return [0.12 + 0.86 * v * Math.cos(a), 0.5 + 0.48 * v * Math.sin(a)]; });
}

export default {
  id: 'celery',
  area: 'wardrobe',
  place: 'on the floor of the gallery, by the cream cricket coat',
  line: 'Celery. Worn, never explained',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, 0.078, 0.02, 0.85, [-0.016, 0.001]);
    shade(g, 0.036, 0.032, 0.5, [0.054, 0.002]);
    const LIE = 0.0013;                                 // it lies on its shade
    const rod = group(g, [0, LIE, 0]);

    // The skin of the stalk: long strings, pale between, a few bruises and flecks. Colour comes from the paint below.
    const strings = canvasTex(256, 512, (pen, w, h) => {
      pen.fillStyle = '#F4F6EC';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 150; k += 1) {
        const x = hash(k * 1.7) * w;
        pen.strokeStyle = hash(k) > 0.45 ? 'rgba(96,128,40,' + (0.08 + 0.2 * hash(k * 3)) + ')' : 'rgba(255,255,240,0.5)';
        pen.lineWidth = 0.6 + 1.5 * hash(k * 5);
        pen.beginPath();
        pen.moveTo(x, hash(k * 7) * h * 0.4);
        pen.bezierCurveTo(x + 3, h * 0.4, x - 3, h * 0.7, x + 2, h * (0.7 + 0.3 * hash(k * 9)));
        pen.stroke();
      }
      for (let k = 0; k < 26; k += 1) { pen.fillStyle = 'rgba(126,104,44,' + 0.22 * hash(k * 2.3) + ')'; pen.beginPath(); pen.ellipse(hash(k * 4.1) * w, hash(k * 6.3) * h, 1 + hash(k), 3 + 7 * hash(k * 8), 0, 0, TAU); pen.fill(); }
    });
    const skin = mat('#FFFFFF', { map: strings, rough: 0.3, shine: 0.8, tinted: true });
    const [COLS, ROWS, BACK] = [56, 16, 45 / 56];
    const bite = { deep: 0, ragged: 0 };
    // Where the stalk ends, across it: square when whole, a mouth's curve with tooth marks when bitten.
    const end = (s, inner) => BUTT + 0.036 * bite.deep * (1 - 0.42 * s * s) + bite.ragged * (0.0016 * Math.abs(Math.sin(s * 7.5)) + 0.0022 * (hash(Math.round(s * 9) + (inner ? 40 : 0)) - 0.5)) + (inner ? 0.001 * bite.ragged : 0);
    const around = (u) => (u < BACK ? [(u / BACK) * 2 - 1, false] : [1 - ((u - BACK) / (1 - BACK)) * 2, true]);
    const stalkAt = (u, v) => {
      const [s, inner] = around(u);
      const x = mix(end(s, inner), NECK + 0.006, v);
      const [z, y] = section(s, inner, girth(x) * (v > 0.97 ? 0.45 : 1));
      const [up, side] = bend(x);
      return [x, y + up, z + side];
    };
    const stalkUv = (u, v) => { const [s, inner] = around(u); return [u, (mix(end(s, inner), NECK, v) - BUTT) / 0.13]; };
    const stalk = put(rod, sheet(COLS, ROWS, stalkAt, stalkUv), skin);
    // The cut face, wet, with the ends of its strings along the back.
    const core = canvasTex(256, 64, (pen, w, h) => {
      const pale = pen.createLinearGradient(0, 0, 0, h);
      pale.addColorStop(0, '#C6DC92'); pale.addColorStop(0.35, '#E8F0C4'); pale.addColorStop(1, '#CFE09A');
      pen.fillStyle = pale;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 160; k += 1) { pen.strokeStyle = 'rgba(150,180,90,0.25)'; pen.beginPath(); pen.arc(hash(k) * w, hash(k * 3) * h, 1.5 + 2 * hash(k * 5), 0, TAU); pen.stroke(); }
      for (let k = 0; k < RIBS + 1; k += 1) { const x = ((k + 0.5) / (RIBS + 1)) * w; pen.fillStyle = '#6A8E2C'; pen.beginPath(); pen.ellipse(x, h * 0.27, 4.4, 8, 0, 0, TAU); pen.fill(); pen.fillStyle = '#E6F0BC'; pen.beginPath(); pen.arc(x, h * 0.25, 1.5, 0, TAU); pen.fill(); }
    });
    const faceAt = (u, v) => {
      const s = u * 2 - 1;
      const [x0, x1] = [end(s, true), end(s, false)];
      const x = mix(x0, x1, v) + (v > 0.1 && v < 0.9 ? bite.ragged * 0.0034 * (hash(Math.round(u * 45) * 3 + Math.round(v * 3) * 17) - 0.25) : 0);
      const k = girth(mix(x0, x1, v));
      const [a, b] = [section(s, true, k), section(s, false, k)];
      const [up, side] = bend(x);
      return [x, mix(a[1], b[1], v) + up, mix(a[0], b[0], v) + side];
    };
    const face = put(rod, sheet(45, 3, faceAt, (u, v) => [u, v]), mat('#FFFFFF', { map: core, rough: 0.22, shine: 0.9, side: THREE.DoubleSide, tinted: true }));
    const recut = () => {
      for (const [mesh, cols, rows, at] of [[stalk, COLS, ROWS, stalkAt], [face, 45, 3, faceAt]]) {
        const place = mesh.geometry.attributes.position;
        for (let j = 0, n = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1, n += 1) place.setXYZ(n, ...at(i / cols, j / rows));
        place.needsUpdate = true;
      }
      const coord = stalk.geometry.attributes.uv;
      for (let j = 0, n = 0; j <= ROWS; j += 1) for (let i = 0; i <= COLS; i += 1, n += 1) coord.setXY(n, ...stalkUv(i / COLS, j / ROWS));
      coord.needsUpdate = true;
      face.geometry.computeVertexNormals();
      tint();
    };

    // The leaves: six stems out of the neck, three leaflets on each, veined.
    const veins = canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#CBD6B4';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 90; k += 1) { pen.fillStyle = 'rgba(70,110,30,' + 0.12 * hash(k) + ')'; pen.beginPath(); pen.arc(w * (0.2 + 0.8 * hash(k * 3)), hash(k * 5) * h, 4 + 14 * hash(k * 7), 0, TAU); pen.fill(); }
      for (const a of [-0.74, 0, 0.74]) {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const at = (r, off) => [w * (0.12 + r * c - off * s), h * (0.5 - r * s - off * c)];
        pen.strokeStyle = 'rgba(255,255,226,0.95)';
        pen.lineWidth = 5;
        pen.beginPath(); pen.moveTo(...at(0, 0)); pen.lineTo(...at(0.84, 0)); pen.stroke();
        pen.lineWidth = 2.2;
        for (let r = 0.26; r < 0.8; r += 0.09) for (const side of [-1, 1]) { pen.beginPath(); pen.moveTo(...at(r, 0)); pen.quadraticCurveTo(...at(r + 0.08, side * 0.05), ...at(r + 0.13, side * 0.16)); pen.stroke(); }
      }
    });
    const green = mat('#FFFFFF', { map: veins, rough: 0.42, shine: 0.75, side: THREE.DoubleSide, tinted: true });
    // [turn, lift, stem, leaflet, z at the neck]
    const leaves = [[0.04, 0.16, 0.036, 0.0235, 0], [0.46, 0.1, 0.031, 0.0195, 0.0035], [-0.5, 0.12, 0.029, 0.02, -0.0035], [0.98, 0.08, 0.018, 0.0155, 0.005], [-1.08, 0.1, 0.017, 0.016, -0.005], [-0.14, 0.62, 0.017, 0.0135, 0.001]].map(([turn, lift, stem, size, z], k) => {
      const tip = [stem, Math.sin(lift) * stem, 0];
      const pieces = [bar([[-0.009 * Math.cos(turn) ** 4, 0, 0], [stem * 0.35, tip[1] * 0.6, 0.0008], tip], (v) => mix(0.0025, 0.0009, v) * Math.min(1, 0.1 + v * 5.4), 6, 7)];
      const own = pieces[0].attributes.uv;
      for (let n = 0; n < own.count; n += 1) own.setXY(n, 0.4, 0.5);
      const stemEnd = own.count;
      for (const [a, back0, part] of [[0, 0, 1], [0.95, 0.24, 0.74], [-0.95, 0.24, 0.74]]) {
        pieces.push(leaflet(size * part, k * 2 + a).rotateZ(a ? 0.1 : -0.12).rotateY(a).translate(tip[0] * (1 - back0), tip[1] * (1 - back0 * 0.7) + 0.0002, 0));
      }
      const geometry = join(pieces);
      const at = [NECK, 0.0056 + (k === 5 ? 0.002 : 0), z + bend(NECK)[1]];
      const mesh = put(rod, geometry, green, at, [0, turn, 0]);
      // Nothing dips through the floor.
      const place = geometry.attributes.position;
      for (let n = 0; n < place.count; n += 1) place.setY(n, Math.max(place.getY(n), 0.0008 + 0.0006 * hash(n) - at[1]));
      geometry.computeVertexNormals();
      return { mesh, turn, stemEnd, sway: spring(0, 15, 0.16), seed: k * 1.9 };
    });

    // The paint: pale at the root, green at the head; purple as far down from the leaves as `flush` has come.
    const ink = (c) => new THREE.Color(c);
    const [root, middle, head, leafy, bright, plum, violet, white] = ['#D3DFA4', '#96BC50', '#6FA236', '#2F7420', '#7DB23C', '#4C1070', '#B040D8', '#FFFFFF'].map(ink);
    let flush = 0;
    // On the plainest graphics a white glow would drown the paint: brighter paint instead.
    if (LOW) for (const m of [skin, green]) { m.emissive.set('#000000'); m.color.setScalar(1.7); }
    const hue = new THREE.Color();
    const dye = (x, strength = 1) => {
      const s = (LONG / 2 - x) / LONG;
      const k = step((flush - s) / 0.16) * strength;
      if (k > 0) hue.lerp(k < 0.75 ? violet : plum, k < 0.75 ? k * 1.2 : 0.9 + 0.08 * step((k - 0.75) * 4));
    };
    const paint = (mesh, each) => {
      const { position, color } = mesh.geometry.attributes;
      const tints = color ?? new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
      for (let n = 0; n < position.count; n += 1) { each(n, position); tints.setXYZ(n, hue.r, hue.g, hue.b); }
      if (!color) mesh.geometry.setAttribute('color', tints);
      tints.needsUpdate = true;
    };
    function tint() {
      paint(stalk, (n, p) => {
        const x = p.getX(n);
        const along = clamp((x - BUTT) / (NECK - BUTT));
        hue.copy(root).lerp(middle, step(along / 0.55)).lerp(head, step((along - 0.5) / 0.5));
        const u = (n % (COLS + 1)) / COLS;
        if (u < BACK) hue.multiplyScalar(0.5 + 0.52 * Math.abs(Math.cos(((u / BACK) * 2 - 1) * RIBS * Math.PI / 2)));
        else hue.lerp(root, 0.4).multiplyScalar(0.8);
        dye(x);
      });
      paint(face, (n, p) => { hue.copy(white); dye(p.getX(n), 0.6); });
      leaves.forEach(({ mesh, turn, stemEnd }) => paint(mesh, (n, p) => {
        const far = Math.hypot(p.getX(n), p.getZ(n)) / 0.055 + 0.25 * Math.sin(n * 0.7 + turn * 9) * 0.5;
        if (n < stemEnd) hue.copy(head).lerp(bright, 0.5); else hue.copy(bright).lerp(leafy, step(far * 1.1));
        dye(NECK + p.getX(n) * Math.cos(turn) + p.getZ(n) * Math.sin(turn));
      }));
    }

    // The pin it was worn by, in at the front and out behind.
    const [from, to] = [new THREE.Vector3(0.012, 0.0145, 0.0215), new THREE.Vector3(-0.025, 0.0018, -0.016)];
    const along = to.clone().sub(from);
    const pin = group(rod, from.toArray());
    pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
    put(pin, new THREE.CylinderGeometry(0.00055, 0.00055, along.length() - 0.006, 12).translate(0, along.length() / 2 - 0.003, 0), metals.steel());
    put(pin, new THREE.ConeGeometry(0.00055, 0.006, 12).translate(0, along.length() - 0.003, 0), metals.steel());
    put(pin, new THREE.SphereGeometry(0.0026, 22, 12), metals.silver());
    put(pin, new THREE.CylinderGeometry(0.0009, 0.0007, 0.0022, 14).translate(0, 0.0032, 0), metals.steel());

    // Dew on its back, from wherever it was fresh this morning.
    const water = glass('#F4FBF4', { body: 0.16, edge: 0.7, shine: 1.7 });
    const dew = Array.from({ length: 9 }, (_, k) => {
      const [x, s] = [mix(-0.04, 0.016, hash(k * 3.3)), (hash(k * 5.9) - 0.4) * 1.1];
      const [z, y] = section(s, false, girth(x));
      const r = 0.0008 + 0.0011 * hash(k * 7.7);
      return new THREE.SphereGeometry(r, 9, 5).scale(1.25, 0.7, 1).translate(x, y + bend(x)[0] + r * 0.2, z + bend(x)[1]);
    });
    put(rod, join(dew), water).renderOrder = 2;

    // The strings a bite leaves behind.
    const thread = mat('#D6E6A0', { rough: 0.4 });
    const threads = [[-0.62, 0.019, 1], [-0.2, 0.025, -1], [0.22, 0.016, 1], [0.6, 0.022, -1]].map(([s, long, curl], k) => {
      const x = BUTT + 0.036 * (1 - 0.42 * s * s) + 0.002;
      const [z, y] = section(s, false, girth(x));
      const top = y * 0.8;
      const h = group(rod, [x, top + bend(x)[0], z * 0.9 + bend(x)[1]]);
      put(h, bar([[0.003, 0, 0], [-long * 0.35, 0.0008, 0.0008 * curl], [-long * 0.72, -top * 0.55, 0.003 * curl], [-long, -top * 0.8, 0.0065 * curl], [-long * 1.12, -top * 0.88, 0.0112 * curl]], (v) => mix(0.00052, 0.00022, v), 11, 5), thread);
      h.visible = false;
      return { h, swing: spring(0, 13 + k * 2, 0.13) };
    });

    // Drops that fly from the bite, lie on the floor and dry; crumbs and leaf flecks with them.
    const bead = new THREE.SphereGeometry(1, 10, 5);
    const drops = Array.from({ length: 10 }, () => { const m = put(g, bead, water, [0, 0.002, 0], [0, 0, 0], 0.001); m.visible = false; m.renderOrder = 2; return { m, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, wet: 0, down: false }; });
    const flecks = motes(g, 30, '#A6CF62', { additive: false, soft: false });
    const bits = Array.from({ length: 30 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), k: 0 }));
    const gas = motes(g, 22, '#A848D0');
    let puff = 0;
    let next = 0;
    const scatter = (n, x, y, z, force = 1) => { for (let k = 0; k < n; k += 1) { const b = bits[next]; next = (next + 1) % bits.length; b.p.set(x, y, z); b.v.set((hash(next * 3 + n) - 0.5) * 0.3, 0.12 + 0.22 * hash(next * 5), (hash(next * 7) - 0.4) * 0.3).multiplyScalar(force); b.k = 1; } };
    const splash = () => drops.forEach((d, k) => { d.p.set(BUTT + 0.03, 0.032, 0.004); d.v.set(-0.05 - 0.26 * hash(k * 3), 0.1 + 0.34 * hash(k * 5), (hash(k * 7) - 0.36) * 0.36); d.r = 0.0008 + 0.0013 * hash(k * 11); d.wet = 1; d.down = false; });

    // Crisp: a crack, a wet tear of air behind it, and small snaps after.
    const crunch = (at, k = 1) => {
      sounds.air(3400, { at, to: 1100, len: 0.09, level: 0.15 * k, q: 0.8 });
      sounds.air(900, { at: at + 0.015, to: 380, len: 0.13, level: 0.09 * k, q: 0.9 });
      for (let n = 0; n < 6; n += 1) sounds.click(at + 0.02 + 0.022 * n + 0.014 * hash(n), 0.05 * k * (0.5 + hash(n * 3)), 2100 + 1900 * hash(n * 7));
    };
    const snap = (at, k = 1) => { sounds.click(at, 0.05 * k, 2500 + 1500 * hash(at * 31)); sounds.air(4200, { at: at + 0.008, len: 0.035, level: 0.035 * k, q: 1.4 }); };
    const state = { count: 0, want: 0, purple: false };
    const rock = spring(0, 17, 0.17);
    tint();

    const colour = () => {
      const again = state.count > 3;
      const held = flush;                             // what the tolling bell has left on its tips
      // It holds its breath, blushes to the root, waits, and takes it all back but for the leaves; then those.
      play.go(0.4, (p) => { rod.scale.set(1 - 0.02 * bump(p), 1 + 0.07 * bump(p), 1 + 0.05 * bump(p)); });
      play.go(1.9, (p) => { flush = Math.max(held, 1.2 * (p < 0.45 ? 0.45 * back(p / 0.45) : 0.45 + 0.55 * ease((p - 0.45) / 0.55))); tint(); }, 0.3);
      play.at(0.35, () => { puff = 1; for (const l of leaves) l.sway.push(1.6 + l.seed * 0.1); });
      play.at(2.25, () => rock.push(1.6));
      play.go(1.5, (p) => { flush = mix(1.2, 0.3, ease(p)); tint(); }, 3.2);
      play.go(0.35, (p) => { flush = mix(0.3, held, ease(p)); tint(); }, again ? 5.9 : 5.2);
      play.at(again ? 5.9 : 5.2, () => { for (const l of leaves) l.sway.push(-2.4); });
      sounds.tone(196, { at: 0.3, to: 118, len: 1.9, level: 0.06, wave: 'triangle', attack: 0.3, vib: [6, 5] });
      sounds.air(500, { at: 0.3, to: 1700, len: 1.7, level: 0.03, q: 2.5, attack: 0.5 });
      sounds.tone(98, { at: 2.2, len: 0.7, level: 0.05, wave: 'triangle', attack: 0.05, vib: [9, 4] });
      sounds.tone(147, { at: 3.2, to: 294, len: 1.4, level: 0.05, wave: 'triangle', attack: 0.2 });
      sounds.struck(1568, { at: again ? 5.95 : 5.25, of: 'glass', len: 0.7, level: 0.045 });
    };
    const eaten = () => {
      play.go(0.42, (p) => { const k = back(p); rod.position.y = LIE + 0.021 * k; rod.rotation.z = -0.24 * k; });
      sounds.air(700, { at: 0.05, to: 1300, len: 0.3, level: 0.03, attack: 0.15 });
      play.at(0.5, () => {
        bite.deep = 1; bite.ragged = 1; recut();
        splash(); scatter(14, BUTT + 0.028, 0.034, 0.004);
        rock.push(4.5);
        for (const l of leaves) l.sway.push(3.4);
        for (const { h, swing } of threads) { h.visible = true; swing.push(9); }
      });
      crunch(0.5, 1.15);
      play.go(0.36, (p) => { const k = 1 - p * p; rod.position.y = LIE + 0.021 * k; rod.rotation.z = -0.24 * k; if (p === 1) { rock.push(-2.2); for (const l of leaves) l.sway.push(-2.5); } }, 0.8);
      sounds.thud(1.16, 0.07, 170);
      // Chewed, with thought.
      [1.45, 1.75, 2.05].forEach((at, k) => crunch(at, 0.4 - 0.08 * k));
      // Then the leaves, quick as a rabbit, all but the last.
      [3, 1, 0, 2, 4].forEach((which, k) => {
        const at = 2.55 + k * 0.19;
        const { mesh } = leaves[which];
        play.go(0.12, (p) => { mesh.scale.setScalar(1 - 0.84 * ease(p)); if (p === 1) scatter(3, 0.05, 0.012, mesh.position.z * 3, 0.6); }, at);
        snap(at, 0.9);
      });
      play.at(3.75, () => leaves[5].sway.push(8));
      sounds.tone(880, { at: 3.75, to: 740, len: 0.35, level: 0.022, vib: [19, 40] });
    };
    const mend = () => {
      const jolts = [0, 0.18, 0.3, 0.52, 0.66, 0.84];
      play.go(1.35, (p) => {
        // By fits: each jolt springs a joint's length and stops.
        const n = jolts.filter((j) => p >= j).length;
        const [a, z] = [jolts[n - 1], jolts[n] ?? 1];
        const done = (n - 1 + Math.min(1, back(clamp((p - a) / (z - a) / 0.6)))) / jolts.length;
        bite.deep = 1 - done; bite.ragged = Math.min(1, (1 - done) * 1.6);
        if (p === 1) { bite.deep = 0; bite.ragged = 0; }
        for (const { h } of threads) { h.position.x = h.userData.x - 0.036 * done; h.scale.setScalar(Math.max(0.01, 1 - done)); if (p === 1) h.visible = false; }
        recut();
      }, 0.15);
      jolts.forEach((j, k) => { snap(0.15 + j * 1.35, 1.1); sounds.tone(260 * 1.12 ** k, { at: 0.15 + j * 1.35, to: 330 * 1.12 ** k, len: 0.09, level: 0.04, wave: 'triangle' }); play.at(0.15 + j * 1.35, () => rock.push(k % 2 ? 0.9 : -0.9)); });
      [2, 1, 4, 3, 0].forEach((which, k) => {
        const at = 1.7 + k * 0.3;
        const l = leaves[which];
        play.go(0.42, (p) => { l.mesh.scale.setScalar(mix(0.16, 1, back(p))); }, at);
        play.at(at + 0.1, () => l.sway.push(k % 2 ? 4 : -4));
        for (let n = 0; n < 4; n += 1) snap(at + 0.035 * n + 0.02 * hash(k + n), 0.6);
        sounds.tone(523 * 2 ** ([0, 2, 4, 7, 12][k] / 12), { at: at + 0.05, len: 0.22, level: 0.03, wave: 'triangle' });
      });
      play.at(3.45, () => { leaves[5].sway.push(5); rock.push(1.4); });
    };
    for (const { h } of threads) h.userData.x = h.position.x;

    return {
      group: g,
      line: (ctx) => {
        if (state.count % 3 === 1) return 'Sound, then. Somebody is peckish';
        if (state.count % 3 === 2) return 'Give it a moment. It has done this before';
        return ctx?.cloister ? 'Purple at the tips. That is never good' : 'Celery. Worn, never explained';
      },
      click(part, ctx) {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        [colour, eaten, mend][n]();
        if (n === 0) ctx?.say?.(ctx.cloister ? 'Purple. There IS gas about' : 'Purple. Gas about, or a blush');
      },
      frame(t, dt0, ctx) {
        play.tick(t);
        const dt = Math.min(dt0, 0.05);
        // With the ship's bell tolling its tips stay purple.
        if (!play.busy) {
          const rest = ctx?.cloister ? 0.2 : 0;
          if (Math.abs(rest - flush) > 0.002) { flush += (rest - flush) * (1 - Math.exp(-dt * 2)); if (Math.abs(rest - flush) <= 0.002) flush = rest; tint(); }
        }
        rod.rotation.x = rock.tick(dt) * 0.35;
        for (const l of leaves) {
          const s = l.sway.tick(dt);
          l.mesh.rotation.set(s * 0.25, l.turn + s * 0.35, Math.max(0, 0.012 + 0.012 * Math.sin(t * 1.3 + l.seed) + Math.abs(s) * 0.5));
        }
        for (const { h, swing } of threads) if (h.visible) { const s = swing.tick(dt); h.rotation.set(0, s * 0.5, -Math.abs(s) * 0.35); }
        for (const d of drops) {
          d.m.visible = d.wet > 0;
          if (!d.m.visible) continue;
          if (!d.down) {
            d.v.y -= 2.6 * dt;
            d.p.addScaledVector(d.v, dt);
            if (d.p.y <= d.r * 0.45) { d.p.y = d.r * 0.4; d.down = true; }
            d.m.scale.setScalar(d.r);
          } else {
            d.wet = Math.max(0, d.wet - dt * 0.09);
            const k = Math.sqrt(d.wet);
            d.m.scale.set(d.r * 1.5 * k, d.r * 0.55 * k + 1e-5, d.r * 1.5 * k);
          }
          d.m.position.copy(d.p);
        }
        bits.forEach((b, k) => {
          if (b.k > 0) {
            if (b.p.y > 0.0012) { b.v.y -= 2.2 * dt; b.p.addScaledVector(b.v, dt); b.p.y = Math.max(0.0012, b.p.y); }
            b.k = Math.max(0, b.k - dt * 0.12);
          }
          flecks.set(k, b.p.x, b.p.y, b.p.z, 0.0008 + 0.0009 * hash(k), clamp(b.k * 3));
        });
        flecks.done();
        puff = Math.max(0, puff - dt * 0.24);
        for (let k = 0; k < gas.n; k += 1) {
          const p = 1 - puff;
          const x = 0.08 - 0.15 * clamp(p * 2 - 0.1 * hash(k)) * hash(k * 3);
          gas.set(k, x + 0.006 * Math.sin(t * 1.4 + k), 0.012 + 0.055 * p * (0.4 + hash(k * 5)), (hash(k * 7) - 0.5) * 0.035 + 0.006 * Math.sin(t + k * 2), 0.014 + 0.022 * p, 0.16 * bump(p) * (puff > 0 ? 1 : 0));
        }
        gas.done();
      },
    };
  },
};
