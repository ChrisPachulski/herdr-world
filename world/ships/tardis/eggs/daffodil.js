// One plastic daffodil in a cheap green glass vase, its price still on it. It turns to face the owner
// when they are not looking, and holds very still when they are. Clicked, it nods, all innocence, and
// puffs glitter at them; clicked again it hums the advertisement it was sold by, its trumpet for a
// mouth; a third time it bows to the ground with a creak and lays a bud beside the vase. When there are
// three it counts them, thinks better of it and takes two back.
import { THREE, mat, glass, lathe, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, sheet, join, hash, mix, ease, bump, clamp, out, TAU } from './craft.js';

const MOUTH = 0.1;                                  // the vase's lip over the ground
const LONG = 0.165;                                 // the stem from there to the flower
const ROWS = 32;
const SIDES = 12;
const LAID = [0.62, -0.62, 0.02];                   // which way from the vase each bud is laid

// A leaf of plastic: wide(v) across, bend(x, v) the lie of its face, thin but with two sides and an edge.
const blade = (cols, rows, long, wide, bend, thick) => sheet(cols, rows, (u, v) => {
  const [x, side] = [Math.cos(u * TAU), Math.sin(u * TAU)];
  const [y, z] = bend(x, v);
  return [x * wide(v), y * long, z + side * thick];
}, (u, v) => [0.5 + 0.5 * Math.cos(u * TAU), v], true);

function drawPetal(pen, w, h) {
  const g = pen.createLinearGradient(0, h, 0, 0);
  for (const [t, c] of [[0, '#C9B32A'], [0.16, '#F2C516'], [0.6, '#FFDB2E'], [1, '#FFE866']]) g.addColorStop(t, c);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 17; k += 1) {
    const x = (k + 0.5) / 17;
    pen.strokeStyle = k === 8 ? 'rgba(170,110,0,0.5)' : 'rgba(190,120,0,' + (0.12 + 0.14 * hash(k)) + ')';
    pen.lineWidth = k === 8 ? 3 : 1.6;
    pen.beginPath();
    pen.moveTo(mix(w / 2, x * w, 0.55), h);
    pen.quadraticCurveTo(x * w, h * 0.5, mix(w / 2, x * w, 0.8), h * 0.04);
    pen.stroke();
  }
  // The flash of the mould along its edges, and the mark of the pin that pushed it out.
  for (const x of [0, w - 5]) { pen.fillStyle = 'rgba(255,248,190,0.75)'; pen.fillRect(x, 0, 5, h); }
  pen.strokeStyle = 'rgba(150,95,0,0.6)';
  pen.lineWidth = 2;
  pen.beginPath(); pen.arc(w * 0.5, h * 0.34, w * 0.075, 0, Math.PI * 2); pen.stroke();
}
function drawSticker(pen, w, h) {
  pen.fillStyle = '#FF7A1E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FFF6DC';
  pen.fillRect(w * 0.045, h * 0.25, w * 0.91, h * 0.69);
  pen.textAlign = 'center';
  pen.fillStyle = '#FFF6DC';
  pen.font = 'bold ' + h * 0.17 + 'px Arial, sans-serif';
  pen.fillText('EVERLASTING', w / 2, h * 0.19);
  pen.fillStyle = '#1E1A18';
  pen.font = 'bold ' + h * 0.38 + 'px Arial, sans-serif';
  pen.fillText('49p', w * 0.52, h * 0.58);
  pen.font = h * 0.115 + 'px Arial, sans-serif';
  pen.fillText('NO WATER. NO SUN.', w / 2, h * 0.78);
  pen.fillText('NO REFUNDS.', w / 2, h * 0.9);
  pen.strokeStyle = 'rgba(90,50,20,0.25)';
  pen.lineWidth = 2;
  pen.beginPath(); pen.moveTo(w * 0.8, 0); pen.lineTo(w, h * 0.3); pen.stroke();
}

export default {
  id: 'daffodil',
  area: 'pool',
  place: 'on the tiles, by a palm\'s pot',
  line: 'A plastic daffodil. It saw you first',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const two = THREE.DoubleSide;
    const petalMat = mat('#FFDF62', { rough: 0.29, map: canvasTex(128, 256, drawPetal), side: two, shine: 0.7 });
    const orange = mat('#F58A0C', { rough: 0.26, side: two, shine: 0.8 });
    const green = mat('#3E9A34', { rough: 0.3, side: two, shine: 0.8 });
    const gold = mat('#F2AE0C', { rough: 0.28, shine: 0.8 });
    const pale = mat('#6FA834', { rough: 0.4, side: two, shine: 0.7 });
    shade(g, 0.032, 0.032, 0.7);

    // The vase: pressed glass, ribbed, with the two seams of its mould and glass nuggets for a weight.
    const swell = [[0.0225, 0.0006], [0.0275, 0.003], [0.029, 0.012], [0.0285, 0.03], [0.0245, 0.05], [0.0175, 0.068], [0.0135, 0.082], [0.0142, 0.092], [0.0185, MOUTH]];
    const line = new THREE.SplineCurve(swell.map(([r, y]) => new THREE.Vector2(r, y)));
    const wall = (inset) => sheet(inset ? 24 : 50, inset ? 8 : 13, (u, v) => {
      const p = line.getPoint(v);
      const a = u * TAU;
      const rib = Math.cos(a * 10) * 0.0006 * bump((v - 0.12) / 0.8);
      const seam = 0.0007 * Math.max(0, 1 - Math.abs(Math.sin(a - Math.PI / 2)) * 9);
      const r = p.x - inset + (inset ? 0 : rib + seam);
      return [Math.sin(a) * r, p.y + (inset ? 0.003 * (1 - v) : 0), Math.cos(a) * r];
    }, (u, v) => [u, v], true);
    const bottle = '#1F9A4C';
    put(g, wall(0.0022), glass(bottle, { body: 0.3, edge: 0.65, side: THREE.BackSide, shine: 0.7 })).renderOrder = 1;
    const outer = put(g, wall(0), glass(bottle, { body: 0.42, edge: 0.95, shine: 1.3 }));
    outer.renderOrder = 3;
    put(g, new THREE.TorusGeometry(0.0176, 0.0013, 6, 36), glass('#5CC583', { body: 0.6, edge: 0.95 }), [0, MOUTH, 0], [Math.PI / 2, 0, 0]).renderOrder = 4;
    put(g, lathe([[0, 0.0008], [0.021, 0.0008], [0.0245, 0.0028], [0.022, 0.006], [0, 0.0068]], 32, 1), glass('#1F7E42', { body: 0.75, edge: 0.95 })).renderOrder = 1;
    const nuggets = [];
    for (let k = 0; k < 12; k += 1) {
      const [a, r] = [k * 2.4, 0.0205 * Math.sqrt((k % 8 + 0.4) / 8)];
      nuggets.push(new THREE.SphereGeometry(0.0052 + 0.0016 * hash(k), 9, 5).scale(1, 0.72, 1).translate(Math.sin(a) * r, 0.0105 + (k > 7 ? 0.0068 : 0), Math.cos(a) * r));
    }
    put(g, join(nuggets), mat('#2F9A62', { rough: 0.1, shine: 1.3 }));
    // The sticker, put on in a hurry.
    const ticket = sheet(14, 6, (u, v) => {
      const [x, y] = [(u - 0.5) * 0.031, (v - 0.5) * 0.021];
      const [xx, yy] = [x * 0.993 - y * 0.12, y * 0.993 + x * 0.12 + 0.027];
      const r = 0.0301 - 0.0035 * clamp((yy - 0.03) / 0.012) + 0.004 * Math.max(0, u + v - 1.7) ** 1.5;
      return [Math.sin(xx / 0.029) * r, yy, Math.cos(xx / 0.029) * r];
    });
    put(g, ticket, mat('#FFFFFF', { rough: 0.45, map: canvasTex(384, 256, drawSticker), side: two, shine: 0.5 })).renderOrder = 5;

    // The plant, which turns in the vase as one.
    const plant = group(g);
    const tube = sheet(SIDES, ROWS, (u, v) => [Math.sin(u * TAU) * 0.0027, v, Math.cos(u * TAU) * 0.0027], undefined, true);
    const stem = put(plant, tube, green);
    stem.frustumCulled = false;
    const leaves = [-1, 1].map((k) => {
      const hinge = group(plant, [k * 0.006, MOUTH, -0.004], [0, k * 0.35, 0]);
      const long = k > 0 ? 0.125 : 0.1;
      const leaf = blade(10, 12, 1, (v) => 0.0078 * Math.min(1, 0.12 + v * 2.2) * Math.max(0.02, 1 - v ** 5) ** 0.7, (x, v) => [-0.03 + v * (long + 0.03) - 0.02 * v ** 4, 0.0022 * x * x], 0.0006);
      const p = leaf.attributes.position;
      for (let i = 0; i < p.count; i += 1) { const up = Math.max(0, p.getY(i)); p.setX(i, p.getX(i) + k * (up * up * 3.6 + up * 0.08)); }
      leaf.computeVertexNormals();
      put(hinge, leaf, green);
      return hinge;
    });

    // The flower, looking along +z.
    const head = group(plant);
    const petals = [];
    for (let k = 0; k < 6; k += 1) {
      const inner = k % 2;
      const one = blade(12, 11, 0.039, (v) => 0.0135 * Math.sin(Math.PI * (0.13 + 0.87 * v ** 0.88)) ** 0.72 + 0.0002, (x, v) => [0.1 + v * 0.95, 0.007 * v * v - 0.004 * v + 0.0032 * x * x * bump(v) + 0.0016 * Math.sin(v * 5 + k) - inner * 0.0016 + 0.0009 * Math.cos(x * 9) * bump(v)], 0.0005);
      petals.push(one.rotateZ((k / 6) * TAU + 0.06 * Math.sin(k * 4)));
    }
    put(head, join(petals), petalMat);
    // The trumpet, open and shut: out along its outside, over the frilled lip, back down its throat.
    const horn = (shut) => sheet(63, 14, (u, v) => {
      const a = u * TAU;
      const s = v < 0.6 ? v / 0.6 : 1 - (v - 0.6) / 0.4;
      const inside = v > 0.6 ? 0.0009 : 0;
      const lip = s ** 5;
      const r = mix(0.0088 + 0.0035 * s + 0.0095 * lip, 0.0088 + 0.0042 * bump(s * 0.9) - 0.0052 * s ** 4, shut);
      const frill = Math.cos(a * 9) * (0.0004 * s + 0.0014 * lip) * (1 - shut * 0.45);
      const seam = !inside && Math.abs(Math.sin(a - 0.8)) < 0.055 ? 0.0005 * (1 - lip) : 0;
      const wide = r + frill - inside + seam;
      return [Math.sin(a) * wide, Math.cos(a) * wide, 0.001 + s * mix(0.031, 0.036, shut) + Math.cos(a * 9 + 1.2) * 0.0009 * lip];
    }, undefined, true);
    const [open, closed] = [horn(0), horn(1)];
    open.morphAttributes.position = [closed.attributes.position];
    open.morphAttributes.normal = [closed.attributes.normal];
    const trumpet = put(head, open, orange);
    trumpet.frustumCulled = false;
    trumpet.updateMorphTargets();
    const inside = [new THREE.SphereGeometry(0.0021, 10, 6).translate(0, 0, 0.023), new THREE.CylinderGeometry(0.0009, 0.0011, 0.022, 6).rotateX(Math.PI / 2).translate(0, 0, 0.012)];
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; inside.push(new THREE.CapsuleGeometry(0.0009, 0.004, 2, 6).rotateX(Math.PI / 2).translate(Math.sin(a) * 0.004, Math.cos(a) * 0.004, 0.017), new THREE.CylinderGeometry(0.0004, 0.0004, 0.016, 4, 1, true).rotateX(Math.PI / 2).translate(Math.sin(a) * 0.004, Math.cos(a) * 0.004, 0.008)); }
    put(head, join(inside), mat('#FFE27A', { rough: 0.4 }));
    put(head, new THREE.SphereGeometry(0.0088, 20, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.25, 1).rotateX(Math.PI / 2).translate(0, 0, 0.0005), mat('#C9610A', { rough: 0.4, shine: 0.6 }));
    // Behind it the green cup it is plugged into, and the papery sheath.
    put(head, lathe([[0.0027, -0.021], [0.0036, -0.0195], [0.0036, -0.017], [0.003, -0.0155], [0.0052, -0.011], [0.0058, -0.006], [0.0086, -0.0006]], 20, 2).rotateX(Math.PI / 2), green);

    // The buds it lays.
    const budYellow = lathe([[0.0028, 0], [0.0056, 0.005], [0.0066, 0.012], [0.005, 0.021], [0.0018, 0.028], [0, 0.0295]], 18, 1).rotateX(Math.PI / 2);
    const budGreen = lathe([[0, -0.017], [0.0019, -0.0168], [0.0019, -0.007], [0.0044, -0.004], [0.005, 0], [0.0062, 0.005], [0.0067, 0.0085], [0.006, 0.0088]], 18, 1).rotateX(Math.PI / 2);
    const buds = LAID.map((way) => {
      const b = group(g, [Math.sin(way) * 0.1, 0.0068, Math.cos(way) * 0.1], [0, way, 0]);
      put(b, budYellow, gold);
      put(b, budGreen, pale);
      b.visible = false;
      return { b, way, turn: way + 1.1, home: b.position.clone() };
    });

    const N = 190;
    const dust = motes(g, N, '#FFD75A', { soft: false });
    const spark = halo(head, '#FFF3B0', 0.05, [0.012, 0.014, 0.034], 0);
    const state = { count: 0, laid: 0, yaw: 0, want: 0, home: 0, bow: 0, puff: 99, sneak: false, from: new THREE.Vector3(), way: 0, drawn: -9 };
    const nod = spring(0, 13, 0.24);
    const tilt = spring(0, 11, 0.25);
    const mouth = spring(0.3, 26, 0.45);
    const sway = spring(0, 9, 0.3);
    const tip = new THREE.Vector3();
    const creak = (at, len, low = 1) => { for (let k = 0; k < 9; k += 1) sounds.tone((310 + 90 * hash(k + state.count)) * low, { at: at + (k / 9) * len, to: (250 + 60 * hash(k)) * low, len: 0.045, level: 0.018, wave: 'sawtooth', band: 1500 }); };

    // Bends the stem: straight in the vase, over at the neck, and as far down as it is bowing.
    const bend = (b) => {
      const [p, n] = [tube.attributes.position, tube.attributes.normal];
      let [y, z, a] = [0.02, 0, 0];
      for (let j = 0, i = 0; j <= ROWS; j += 1) {
        const step = j === 0 ? 0 : j < 3 ? 0.04 : LONG / (ROWS - 2);
        const over = clamp((j - 2) / (ROWS - 2));
        a = 0.1 * over + 1.32 * ease(clamp((over - 0.74) / 0.26)) + b * 1.78 * ease(clamp(over / 0.42));
        y += Math.cos(a) * step;
        z += Math.sin(a) * step;
        for (let c = 0; c <= SIDES; c += 1, i += 1) {
          const f = (c / SIDES) * TAU;
          const r = 0.0026 + (c % 6 === 0 ? 0.0006 : 0);
          const [cx, sx] = [Math.sin(f), Math.cos(f)];
          p.setXYZ(i, cx * r, y - Math.sin(a) * sx * r, z + Math.cos(a) * sx * r);
          n.setXYZ(i, cx, -Math.sin(a) * sx, Math.cos(a) * sx);
        }
      }
      p.needsUpdate = n.needsUpdate = true;
      head.position.set(0, y + Math.cos(a) * 0.019, z + Math.sin(a) * 0.019);
      head.rotation.x = a - Math.PI / 2;
      state.drawn = b;
    };
    bend(0);
    // Where its trumpet is, in the find's own room, 'far' down its throat's line.
    const throat = (far, into) => {
      const f = head.rotation.x;
      const z = head.position.z + Math.cos(f) * far;
      return into.set(Math.sin(state.yaw) * z, head.position.y - Math.sin(f) * far, Math.cos(state.yaw) * z);
    };
    const bowTo = (way, wait, len) => {
      let first = null;
      play.go(len, (p) => { first ??= state.yaw; state.yaw = mix(first, way, ease(clamp(p * 2))); state.want = state.yaw; state.bow = p < 0.18 ? -0.12 * bump(p / 0.36) : mix(-0.12, 0.9, ease((p - 0.18) / 0.82)); }, wait);
      creak(wait + len * 0.2, len * 0.7);
    };
    const rise = (wait, len) => { let first = null; play.go(len, (p) => { first ??= state.yaw; state.yaw = mix(first, state.home, ease(p)); state.want = state.yaw; state.bow = 0.9 * (1 - ease(p)); if (p === 1) nod.push(-2.5); }, wait); creak(wait, len * 0.7, 1.25); };

    const acts = [
      // All innocence, and then the glitter.
      () => {
        for (const [at, by] of [[0.05, 3.6], [0.5, 3.2]]) { play.at(at, () => nod.push(by)); sounds.tone(520, { at, to: 390, len: 0.09, level: 0.03, wave: 'triangle' }); }
        play.at(0.95, () => { tilt.to = 0.42; });
        play.go(0.5, (p) => { mouth.to = mix(0.3, 1, p); nod.to = -0.3 * p; }, 1.25);
        sounds.air(700, { at: 1.25, to: 1900, len: 0.45, level: 0.03, attack: 0.3 });
        play.at(1.8, () => { mouth.to = 0; mouth.push(-14); nod.to = 0; nod.push(5); throat(0.034, state.from); state.way = state.yaw; state.puff = 0; });
        sounds.air(2600, { at: 1.8, to: 700, len: 0.3, level: 0.1 });
        for (let k = 0; k < 12; k += 1) sounds.tone(2600 + 2600 * hash(k), { at: 1.86 + k * 0.09 + 0.05 * hash(k * 3), len: 0.25, level: 0.012 });
        play.at(3, () => { mouth.to = 0.3; tilt.to = 0; });
        play.at(3.6, () => {});
      },
      // The advertisement: four bars, hummed through the nose, and the gleam at the end.
      () => {
        const tune = [[0, 1], [4, 1], [7, 1], [9, 2], [7, 1], [5, 1], [4, 1], [2, 1], [7, 3], [null, 1], [7, 1], [9, 1], [11, 1], [12, 4]];
        let at = 0.35;
        play.at(0, () => { nod.to = -0.16; });
        tune.forEach(([s, n], k) => {
          const len = n * 0.17;
          if (s !== null) {
            const f = 392 * 2 ** (s / 12);
            sounds.tone(f, { at, len: len + 0.05, level: 0.05, wave: 'sawtooth', band: 1250, q: 3, attack: 0.03, vib: [6, 5] });
            sounds.tone(f / 2, { at, len, level: 0.03, wave: 'triangle', attack: 0.02 });
            play.at(at, () => { mouth.to = 0; tilt.to = (k % 2 ? 1 : -1) * 0.2; sway.to = (k % 2 ? 1 : -1) * 0.3; });
            play.at(at + len * 0.72, () => { mouth.to = 0.95; });
          }
          at += len;
        });
        play.at(at - 0.6, () => { nod.to = -0.4; mouth.to = -0.1; tilt.to = 0; sway.to = 0.55; });
        play.go(0.9, (p) => { spark.material.opacity = bump(p); spark.scale.setScalar(0.02 + 0.07 * bump(p)); }, at + 0.02);
        sounds.struck(2093, { at: at + 0.02, len: 1.3, level: 0.05, of: 'glass' });
        play.at(at + 1, () => { nod.to = 0; mouth.to = 0.3; sway.to = 0; });
      },
      // Down with a creak, to lay one more; or, with three there, to count them and take two back.
      () => {
        if (state.laid < 3) {
          const { b, way, home } = buds[state.laid];
          state.laid += 1;
          bowTo(way, 0, 1.5);
          play.go(0.45, (p) => { mouth.to = mix(0.3, -0.15, p); nod.to = 0.12 * bump(p); }, 1.45);
          play.go(0.5, (p) => {
            b.visible = true;
            throat(mix(0.012, 0.04, clamp(p * 2)), tip);
            const drop = clamp((p - 0.4) / 0.6);
            b.position.set(mix(tip.x, home.x, drop), mix(tip.y, home.y, drop * drop), mix(tip.z, home.z, drop));
            b.scale.setScalar(mix(0.55, 1, ease(p)));
            b.rotation.set(mix(1.5, 0, ease(drop)), way, 0);
          }, 1.85);
          play.go(0.35, (p) => { b.position.y = home.y + 0.008 * bump(p) * (1 - p * 0.4); b.rotation.z = Math.sin(p * 9) * 0.3 * (1 - p); }, 2.36);
          sounds.tone(300, { at: 1.85, to: 760, len: 0.09, level: 0.07 });
          for (const [t, l] of [[2.35, 0.07], [2.7, 0.035]]) { sounds.struck(900, { at: t, of: 'wood', level: l }); sounds.click(t, l * 0.5, 2400); }
          play.at(2.5, () => { mouth.to = 0.3; nod.to = 0; });
          rise(2.85, 1.2);
          return;
        }
        bowTo(buds[0].way, 0, 1.2);
        buds.forEach(({ way }, k) => {
          const at = 1.25 + k * 0.5;
          let first = null;
          play.go(0.3, (p) => { first ??= state.yaw; state.yaw = mix(first, way, ease(p)); state.want = state.yaw; }, at);
          play.at(at + 0.3, () => { nod.push(2); mouth.push(-6); });
          sounds.struck(660 * 2 ** (k / 6), { at: at + 0.32, of: 'comb', len: 0.5, level: 0.06 });
        });
        [2, 1].forEach((k, n) => {
          const { b, way, home } = buds[k];
          const at = 3.05 + n * 0.75;
          let first = null;
          play.go(0.25, (p) => { first ??= state.yaw; state.yaw = mix(first, way, ease(p)); state.want = state.yaw; mouth.to = -0.1; }, at);
          play.go(0.3, (p) => { throat(0.014, tip); b.position.lerpVectors(home, tip, p * p); b.scale.setScalar(Math.max(0.01, 1 - 0.75 * p * p)); b.rotation.x = -1.4 * p; if (p === 1) { b.visible = false; b.rotation.x = 0; mouth.to = 1; } }, at + 0.28);
          sounds.air(500, { at: at + 0.28, to: 2400, len: 0.28, level: 0.06, attack: 0.2 });
          sounds.tone(420, { at: at + 0.56, to: 180, len: 0.1, level: 0.07 });
        });
        rise(4.7, 1.2);
        play.at(5.9, () => { state.laid = 1; mouth.to = 0.3; tilt.push(3); });
      },
    ];
    return {
      group: g,
      line: () => (state.count % 3 === 1 ? 'It would like to sell you something' : state.count % 3 === 2 ? (state.laid === 3 ? 'Three buds. It is about to count them' : 'It is feeling generous. Stand clear') : state.laid ? 'Everlasting. And apparently increasing' : 'A plastic daffodil. It saw you first'),
      click(part, ctx) {
        if (play.busy) return;
        state.sneak = false;
        if (ctx?.eye) { const to = Math.atan2(ctx.eye.x, ctx.eye.z); state.want = state.yaw + Math.atan2(Math.sin(to - state.yaw), Math.cos(to - state.yaw)); }
        state.home = state.want;
        acts[state.count % 3]();
        state.count += 1;
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        // Seen, it is a thing in a vase. Not seen, it comes round; caught at it, it starts and looks away.
        if (!play.busy && ctx?.eye) {
          const [ex, ey, ez] = [ctx.eye.x, ctx.eye.y - 0.2, ctx.eye.z];
          const far = Math.hypot(ex, ey, ez) || 1;
          const f = ctx.facing;
          const seen = !f || -(ex * f.x + ey * f.y + ez * f.z) / (far * (f.length?.() || 1)) > 0.86;
          const to = Math.atan2(ex, ez);
          const off = Math.atan2(Math.sin(to - state.yaw), Math.cos(to - state.yaw));
          if (!seen) {
            if (Math.abs(off) > 0.04) state.sneak = Math.abs(off) > 0.15 || state.sneak;
            state.want = state.yaw + clamp(off, -0.6 * step * 3, 0.6 * step * 3);
            state.yaw += clamp(off, -0.6 * step, 0.6 * step);
            // The buds have learnt it from somewhere.
            for (const bud of buds) { const o = Math.atan2(Math.sin(to - bud.b.rotation.y), Math.cos(to - bud.b.rotation.y)); bud.b.rotation.y += clamp(o, -0.4 * step, 0.4 * step); }
          } else if (state.sneak) {
            state.sneak = false;
            state.want = state.yaw - Math.sign(off || 1) * 0.35;
            nod.push(-3); tilt.push(4); sway.push(2);
            sounds.tone(480, { to: 300, len: 0.07, level: 0.025, wave: 'triangle' });
            ctx.say?.('It was facing the other way');
          }
        }
        if (state.bow === 0) state.yaw += (state.want - state.yaw) * (1 - Math.exp(-step * 5));
        const b = state.bow + nod.tick(dt) * 0.55;
        if (Math.abs(b - state.drawn) > 0.0004) bend(b);
        plant.rotation.y = state.yaw;
        head.rotation.z = tilt.tick(dt);
        trumpet.morphTargetInfluences[0] = clamp(mouth.tick(dt), -0.2, 1.05);
        const s = sway.tick(dt);
        leaves.forEach((l, k) => { l.rotation.z = s * (k ? -1 : 1) * 0.5 + state.bow * (k ? 0.12 : -0.12); l.rotation.x = clamp(state.bow, -0.2, 1) * 0.25; });
        // The glitter goes out in a cone, hangs, comes down and lies winking a little while.
        if (state.puff < 6) {
          state.puff += step;
          const age = state.puff;
          for (let k = 0; k < N; k += 1) {
            const [h1, h2, h3] = [hash(k * 1.7), hash(k * 3.3), hash(k * 5.9)];
            const go = (0.04 + 0.085 * h1) * out(clamp(age / 0.9));
            const a = state.way + (h2 - 0.5) * 1.3 + Math.sin(age * 2 + k) * 0.04;
            const y = state.from.y + (h3 - 0.35) * 0.11 * out(clamp(age / 0.8)) - 0.028 * age * age * (0.5 + h1);
            const k1 = age < 5.9 ? clamp((5.4 - age) / 2) * (0.25 + 0.75 * Math.abs(Math.sin(age * (5 + 6 * h1) * (y > 0.002 ? 1 : 0.3) + k))) : 0;
            dust.set(k, state.from.x + Math.sin(a) * go, Math.max(0.0015, y), state.from.z + Math.cos(a) * go, 0.0009 + 0.0014 * h2, k1);
          }
          dust.done();
        }
      },
    };
  },
};
